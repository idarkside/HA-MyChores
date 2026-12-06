// JWT secret and VAPID keys. Taken from env if set, otherwise generated once into DATA_DIR/secrets.json.

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), "data");
}

function generate() {
  const webpush = require("web-push");
  const vapid = webpush.generateVAPIDKeys();
  return {
    jwt_secret: crypto.randomBytes(48).toString("base64url"),
    vapid_public_key: vapid.publicKey,
    vapid_private_key: vapid.privateKey,
    created_at: new Date().toISOString(),
  };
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

  const fresh = saved && saved.jwt_secret && saved.vapid_public_key && saved.vapid_private_key ? null : generate();
  if (fresh) {
    const merged = { ...fresh, ...(saved || {}) };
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
  };
  return g.__mychoresSecrets;
}

module.exports = { load, dataDir };
