// Shared MySQL/MariaDB pool. Sessions run in UTC; DATE columns come back as strings.

const mysql = require("mysql2/promise");
const { ensureSchema } = require("./schema");

function createPool() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE || "mychores",
    waitForConnections: true,
    connectionLimit: 8,
    queueLimit: 0,
    timezone: "Z",
    dateStrings: ["DATE"],
    charset: "utf8mb4",
  });
  pool.on("connection", conn => conn.query("SET time_zone = '+00:00'"));
  return pool;
}

function getPool() {
  const g = globalThis;
  if (!g.__mychoresPool) g.__mychoresPool = createPool();
  return g.__mychoresPool;
}

const rawQuery = (sql, params) => getPool().query(sql, params);

// Fine to fail if the account can't create databases; it must exist already then.
async function createDatabaseIfMissing() {
  const name = process.env.MYSQL_DATABASE || "mychores";
  if (!/^[A-Za-z0-9_]{1,64}$/.test(name)) throw new Error(`MYSQL_DATABASE "${name}" may only use letters, numbers and _`);
  let conn;
  try {
    conn = await mysql.createConnection({
      host: process.env.MYSQL_HOST || "127.0.0.1",
      port: Number(process.env.MYSQL_PORT) || 3306,
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
    });
    const [rows] = await conn.query("SHOW DATABASES LIKE ?", [name]);
    if (!rows.length) {
      await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
      console.log(`Created database ${name}`);
    }
  } catch (e) {
    if (e.code === "ECONNREFUSED" || e.code === "ENOTFOUND" || e.code === "ETIMEDOUT") throw e;
    console.error(`Couldn't check or create database ${name} (${e.code || e.message}); assuming it exists`);
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}

function ready() {
  const g = globalThis;
  if (!g.__mychoresSchema) {
    g.__mychoresSchema = createDatabaseIfMissing().then(() => ensureSchema(rawQuery)).catch(e => {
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

module.exports = { query, ready, getPool };
