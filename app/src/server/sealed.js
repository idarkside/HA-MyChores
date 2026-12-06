// Encrypts values saved in the database (PC PINs and VNC passwords) with the
// key in secrets.json, so a database dump alone doesn't give them away.

const crypto = require("crypto");
const { load } = require("./secrets");

const PREFIX = "v1:";

function key() {
  const k = load().fieldKey;
  if (!k) throw new Error("No encryption key in secrets.json");
  return Buffer.from(k, "base64");
}

function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(String(text), "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

/** The original text, or throws if the key has changed since it was saved. */
function unseal(value) {
  if (value === null || value === undefined || value === "") return null;
  if (!String(value).startsWith(PREFIX)) throw new Error("Not a sealed value");
  const raw = Buffer.from(String(value).slice(PREFIX.length), "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

module.exports = { seal, unseal };
