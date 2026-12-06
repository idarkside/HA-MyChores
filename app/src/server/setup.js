// First-run setup. Open until the first parent account exists.

const { query, getPool } = require("./db");
const { getString, setString } = require("./settings");
const { createUser } = require("./users");

const HOUSEHOLD = "HouseholdName";

async function setupNeeded() {
  const [rows] = await query("SELECT 1 FROM Users WHERE is_admin = 1 LIMIT 1");
  return rows.length === 0;
}

const householdName = () => getString(HOUSEHOLD, null);

function cleanHousehold(name) {
  const s = String(name || "").replace(/\s+/g, " ").trim().slice(0, 64);
  if (!s) throw Object.assign(new Error("Give your household a name."), { status: 400 });
  return s;
}

async function setHouseholdName(name) {
  const s = cleanHousehold(name);
  await setString(HOUSEHOLD, s);
  return s;
}

// The lock stops two people setting up at once.
async function runSetup({ household, name, username, password }) {
  const hh = cleanHousehold(household);
  if (!String(name || "").trim()) throw Object.assign(new Error("Enter your name."), { status: 400 });
  await query("SELECT 1"); // make sure the schema exists before locking
  const conn = await getPool().getConnection();
  try {
    const [[lock]] = await conn.query("SELECT GET_LOCK('mychores_setup', 10) AS got");
    if (!Number(lock.got)) throw Object.assign(new Error("Setup is busy. Try again."), { status: 503 });
    try {
      if (!(await setupNeeded())) throw Object.assign(new Error("MyChores is already set up. Log in instead."), { status: 409 });
      const id = await createUser({ username, password, name, isAdmin: true });
      await setString(HOUSEHOLD, hh);
      console.log(`Set up household "${hh}" with parent ${username}`);
      return id;
    } finally {
      await conn.query("SELECT RELEASE_LOCK('mychores_setup')");
    }
  } finally {
    conn.release();
  }
}

module.exports = { setupNeeded, householdName, setHouseholdName, runSetup };
