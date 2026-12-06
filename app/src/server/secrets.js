// JWT secret, VAPID keys and the key that encrypts saved PC PINs. Taken from env if set,
// otherwise generated once into DATA_DIR/secrets.json.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

// Fills in whatever is missing, so older files gain new keys.
function generateMissing(saved) {
  const out = {};
  if (!saved.jwt_secret) out.jwt_secret = crypto.randomBytes(48).toString("base64url");
  if (!saved.vapid_public_key || !saved.vapid_private_key) {
    const vapid = require("web-push").generateVAPIDKeys();
    out.vapid_public_key = vapid.publicKey;
    out.vapid_private_key = vapid.privateKey;
  }
  if (!saved.field_key) out.field_key = crypto.randomBytes(32).toString("base64");
  if (Object.keys(out).length && !saved.created_at) out.created_at = new Date().toISOString();
  return out;
}

function load() {
  const g = globalThis;
  if (g.__mychoresSecrets) return g.__mychoresSecrets;

  const dir = dataDir();
  const file = path.join(dir, "secrets.json");
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") console.error(`Could not read ${file}:`, e.message);
  }

  saved ||= {};
  const fresh = generateMissing(saved);
  if (Object.keys(fresh).length) {
    const merged = { ...saved, ...fresh };
    try {
      fs.mkdirSync(dir, { recursive: true });
      // Write then rename so a crash can't leave a half-written file.
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(merged, null, 2), { mode: 0o600 });
      fs.renameSync(`${file}.tmp`, file);
      console.log(`Generated app secrets in ${file}`);
    } catch (e) {
      console.error(`Could not save secrets to ${file} (${e.message}); sessions will end when the app restarts`);
    }
    saved = merged;
  }

  g.__mychoresSecrets = {
    jwtSecret: process.env.JWT_SECRET || saved.jwt_secret,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || saved.vapid_public_key,
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || saved.vapid_private_key,
    fieldKey: saved.field_key,
  };
  return g.__mychoresSecrets;
}

module.exports = { load, dataDir };
