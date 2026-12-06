// Cookie sessions (signed JWT). withAuth re-reads the user on every request.
// req.session = { uid, isAdmin, name }

const { SignJWT, jwtVerify } = require("jose");
const { load } = require("./secrets");
const { query } = require("./db");

const COOKIE = "mychores_session";
const MAX_AGE_DAYS = 30;

const key = () => new TextEncoder().encode(load().jwtSecret);
const cookiePath = () => (process.env.NEXT_PUBLIC_BASE_PATH || "") || "/";

function isHttps(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  return proto === "https" || Boolean(req.socket?.encrypted);
}

async function createSession(res, req, user) {
  const token = await new SignJWT({ adm: user.is_admin ? 1 : 0 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.user_id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_DAYS}d`)
    .sign(key());
  const parts = [
    `${COOKIE}=${token}`,
    `Path=${cookiePath()}`,
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${MAX_AGE_DAYS * 86400}`,
  ];
  if (isHttps(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearSession(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=${cookiePath()}; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function readCookie(req) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return v.join("=");
  }
  return null;
}

/** The signed-in user ({ uid, isAdmin, name }) or null. */
async function getSession(req) {
  const token = readCookie(req);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    const uid = Number(payload.sub);
    if (!uid) return null;
    const [rows] = await query("SELECT user_id, name, is_admin FROM Users WHERE user_id = ? LIMIT 1", [uid]);
    if (!rows.length) return null;
    return { uid, isAdmin: Number(rows[0].is_admin) === 1, name: rows[0].name };
  } catch {
    return null;
  }
}

function withAuth(handler, { parent = false } = {}) {
  return async function authed(req, res) {
    const session = await getSession(req).catch(() => null);
    if (!session) return res.status(401).json({ error: "Please log in." });
    if (parent && !session.isAdmin) return res.status(403).json({ error: "Parents only." });
    req.session = session;
    try {
      return await handler(req, res);
    } catch (error) {
      console.error(`${req.method} ${req.url} failed:`, error);
      if (!res.headersSent) res.status(500).json({ error: "Something went wrong." });
    }
  };
}

/** Parents can act for anyone; children only for themselves. */
const canAccess = (req, userId) => !!req.session && (req.session.isAdmin || Number(userId) === req.session.uid);

/** The child a request is about: the given id, or the caller. */
const targetUser = (req, given) => (given === undefined || given === null || given === "" ? req.session.uid : Number(given));

module.exports = { withAuth, getSession, createSession, clearSession, canAccess, targetUser };
