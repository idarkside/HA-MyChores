// Household settings stored in SystemSettings (name, Status, String).

const { query } = require("./db");

async function getString(name, fallback = null) {
  const [rows] = await query("SELECT String FROM SystemSettings WHERE name = ? LIMIT 1", [name]);
  return rows[0]?.String ?? fallback;
}

async function getFlag(name, fallback = false) {
  const [rows] = await query("SELECT Status FROM SystemSettings WHERE name = ? LIMIT 1", [name]);
  return rows.length ? Number(rows[0].Status) === 1 : fallback;
}

async function setString(name, value) {
  await query(
    "INSERT INTO SystemSettings (name, String) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET String = excluded.String",
    [name, value]
  );
}

async function setFlag(name, value) {
  await query(
    "INSERT INTO SystemSettings (name, Status) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET Status = excluded.Status",
    [name, value ? 1 : 0]
  );
}

module.exports = { getString, getFlag, setString, setFlag };
