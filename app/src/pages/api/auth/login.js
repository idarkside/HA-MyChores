import bcrypt from "bcryptjs";
import { query } from "@/server/db";
import { createSession } from "@/server/auth";
import { timeZone } from "@/server/time";
import { publicUser } from "@/server/users";
import { waitFor, recordFailure, recordSuccess } from "@/server/login-limit";

// POST /api/auth/login { username, password } -> { user, timeZone } and a session cookie
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Missing username or password." });
  const wait = waitFor(req, username);
  if (wait > 0) {
    const minutes = Math.ceil(wait / 60000);
    res.setHeader("Retry-After", String(Math.ceil(wait / 1000)));
    return res.status(429).json({ error: `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` });
  }
  try {
    const [rows] = await query("SELECT * FROM Users WHERE username = ? LIMIT 1", [String(username).trim()]);
    const ok = rows.length > 0 && (await bcrypt.compare(String(password), rows[0].password));
    // Same answer for an unknown user and a wrong password.
    if (!ok) {
      recordFailure(req, username);
      return res.status(401).json({ error: "That username or password isn't right." });
    }
    recordSuccess(req, username);
    await createSession(res, req, rows[0]);
    return res.status(200).json({ user: publicUser(rows[0]), timeZone: timeZone() });
  } catch (error) {
    console.error("Login failed:", error);
    return res.status(500).json({ error: "Couldn't log in right now." });
  }
}
