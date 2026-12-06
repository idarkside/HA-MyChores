// First-run setup. Open until the first parent account exists.

const { query } = require("./db");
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

// One setup at a time, so two people can't both become the first parent.
let setupChain = Promise.resolve();

async function runSetup({ household, name, username, password }) {
  const hh = cleanHousehold(household);
  if (!String(name || "").trim()) throw Object.assign(new Error("Enter your name."), { status: 400 });
  const run = setupChain.then(async () => {
    if (!(await setupNeeded())) throw Object.assign(new Error("MyChores is already set up. Log in instead."), { status: 409 });
    const id = await createUser({ username, password, name, isAdmin: true });
    await setString(HOUSEHOLD, hh);
    console.log(`Set up household "${hh}" with parent ${username}`);
    return id;
  });
  setupChain = run.catch(() => {});
  return run;
}

module.exports = { setupNeeded, householdName, setHouseholdName, runSetup };
