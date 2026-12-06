// SQLite database in DATA_DIR/mychores.db. query() gives [rows] for reads and
// [{ affectedRows, insertId }] for writes.
// Timestamps are stored as UTC "YYYY-MM-DD HH:MM:SS" and come back as Dates.

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");
const { ensureSchema } = require("./schema");

function dbFile() {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "mychores.db");
}

function getDb() {
  const g = globalThis;
  if (!g.__mychoresDb) {
    const db = new Database(dbFile());
    db.pragma("journal_mode = WAL");
    db.pragma("busy_timeout = 5000");
    g.__mychoresDb = db;
  }
  return g.__mychoresDb;
}

const sqlTime = d => d.toISOString().slice(0, 19).replace("T", " ");

function toParam(v) {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return sqlTime(v);
  if (typeof v === "boolean") return v ? 1 : 0;
  return v;
}

// "IN (?)" with an array gets one placeholder per item.
function expand(sql, params = []) {
  if (!params.some(Array.isArray)) return { sql, params: params.map(toParam) };
  const out = [];
  let i = 0;
  let quoted = false;
  let text = "";
  for (const ch of sql) {
    if (ch === "'") quoted = !quoted;
    if (ch === "?" && !quoted) {
      const p = params[i++];
      if (Array.isArray(p)) {
        if (p.length) { text += p.map(() => "?").join(", "); out.push(...p.map(toParam)); }
        else text += "NULL";
      } else { text += "?"; out.push(toParam(p)); }
      continue;
    }
    text += ch;
  }
  return { sql: text, params: out };
}

const statements = new Map();
function prepare(sql) {
  let stmt = statements.get(sql);
  if (!stmt) {
    if (statements.size > 500) statements.clear();
    stmt = getDb().prepare(sql);
    const times = stmt.reader ? stmt.columns().filter(c => /^TIMESTAMP/i.test(c.type || "")).map(c => c.name) : [];
    stmt = { stmt, times };
    statements.set(sql, stmt);
  }
  return stmt;
}

const toDate = v => (typeof v === "string" ? new Date(v.replace(" ", "T") + "Z") : v);

function rawQuery(sql, params) {
  const x = expand(sql, params);
  const { stmt, times } = prepare(x.sql);
  if (stmt.reader) {
    const rows = stmt.all(x.params);
    if (times.length) for (const row of rows) for (const c of times) row[c] = toDate(row[c]);
    return [rows];
  }
  const info = stmt.run(x.params);
  return [{ affectedRows: info.changes, insertId: Number(info.lastInsertRowid) }];
}

function ready() {
  const g = globalThis;
  if (!g.__mychoresSchema) {
    g.__mychoresSchema = Promise.resolve().then(() => ensureSchema(async (s, p) => rawQuery(s, p))).catch(e => {
      g.__mychoresSchema = null;
      throw e;
    });
  }
  return g.__mychoresSchema;
}

async function query(sql, params) {
  await ready();
  return rawQuery(sql, params);
}

function close() {
  const g = globalThis;
  statements.clear();
  if (g.__mychoresDb) g.__mychoresDb.close();
  g.__mychoresDb = null;
  g.__mychoresSchema = null;
}

module.exports = { query, ready, close, dbFile, sqlTime };
