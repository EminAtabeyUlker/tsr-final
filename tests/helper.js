// Shared setup for the test files.
// The tests use their own database (<DB_NAME>_test), so the demo data is not touched.
const fs = require("node:fs");
const path = require("node:path");
const { createPool, createDatabase, loadDemoData, mainDatabase } = require("../src/db");
const { createServer } = require("../src/server");

const testDatabase = `${mainDatabase}_test`;

// Starts the real application on a free port, connected to the test database.
async function startApplication() {
  await createDatabase(testDatabase);
  const pool = createPool(testDatabase);
  const server = createServer(pool);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/`;

  const alertModule = fs.existsSync(path.join(__dirname, "..", "src", "alerts.js"));
  console.log(`Run at ${new Date().toLocaleString("sv-SE")} | alert module installed: ${alertModule ? "yes" : "no"}`);

  return {
    // Same initial conditions for every test: schema.sql and seed.sql are loaded again.
    reset: () => loadDemoData(pool),
    query: async (sql, values) => (await pool.query(sql, values)).rows,
    get: async (url) => (await fetch(base + url)).json(),
    post: async (url, body = {}) => {
      const response = await fetch(base + url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    },
    stop: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await pool.end();
    },
  };
}

module.exports = { startApplication };
