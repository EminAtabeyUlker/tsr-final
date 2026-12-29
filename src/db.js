// Database connection and database setup.
// Connection settings come from the .env file (never committed).
const fs = require("node:fs");
const path = require("node:path");
const { Pool } = require("pg");

function settings(database) {
  return {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
    database,
  };
}

const mainDatabase = process.env.DB_NAME || "tsr_final";

function createPool(database = mainDatabase) {
  return new Pool(settings(database));
}

// Creates the database if it does not exist yet.
async function createDatabase(database) {
  if (!/^[a-z_]+$/.test(database)) throw new Error("Invalid database name");
  const pool = createPool("postgres");
  try {
    const found = await pool.query("SELECT 1 FROM pg_database WHERE datname = $1", [database]);
    if (found.rows.length === 0) await pool.query(`CREATE DATABASE ${database}`);
  } finally {
    await pool.end();
  }
}

// Loads schema.sql and seed.sql, so the data always starts from the same state.
async function loadDemoData(pool) {
  for (const file of ["schema.sql", "seed.sql"]) {
    const sql = fs.readFileSync(path.join(__dirname, "..", "database", file), "utf8");
    await pool.query(sql);
  }
}

module.exports = { createPool, createDatabase, loadDemoData, mainDatabase };
