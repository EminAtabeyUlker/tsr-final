// Creates the database (if needed) and loads schema.sql and seed.sql.
// Run with: npm run setup. Running it again resets the demo data.
const { createPool, createDatabase, loadDemoData, mainDatabase } = require("../src/db");

async function main() {
  await createDatabase(mainDatabase);
  const pool = createPool();
  try {
    await loadDemoData(pool);
    const result = await pool.query("SELECT count(*)::int AS total FROM service_request");
    console.log(`Database ${mainDatabase} is ready with ${result.rows[0].total} demo requests.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Setup failed:", error.message);
  console.error("Check that PostgreSQL is running and that DB_PASSWORD in .env is correct.");
  process.exitCode = 1;
});
