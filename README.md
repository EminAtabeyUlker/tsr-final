# Technical Service and Repair Tracking System

SE 342 Software Validation and Testing, final project. Emin Atabey Ülker.

A customer opens a request for a faulty device, a technician prepares a quote and the customer accepts or declines it. A repair can start only after the quote is accepted. The application covers the midterm requirements FR-01 to FR-08 and a new alert module (FR-09, FR-10): a quote that has waited 3 days or more for a customer decision is shown in an alert.

## Run

You need Node.js 22 or newer and PostgreSQL 16 or newer.

1. Copy `.env.example` to `.env` and write your own PostgreSQL password. The `.env` file is never committed.
2. `npm install`
3. `npm run setup` creates the database `tsr_final` and loads the schema and the demo data. Run it again to reset the data.
4. `npm start`, then open http://localhost:3000

The application accepts connections only from the same computer. All demo customers and phone numbers are invented.

## Tests

- `npm run test:after` runs TC-01 to TC-09 and TC-15 (existing functions)
- `npm run test:module` runs TC-10 to TC-14 (alert module)

The tests start the application with a separate database, `tsr_final_test`, and load the same data before every test. The results are saved in `outputs/`. `01-before-module.txt` is the run of the existing tests before the alert module was added; in that run TC-15 failed and showed a defect that is now fixed.

## Files

- `src/service.js` functions for FR-01 to FR-08, `src/alerts.js` alert module, `src/server.js` web server, `src/db.js` database connection
- `public/` the page
- `database/` schema.sql and seed.sql
- `tests/` automated tests
- `docs/` requirements, static review and test cases
- `diagrams/` use case (updated), sequence and ER diagrams
- `outputs/` test results

## LLM use

I used Claude to write the first version of the code, tests and documents. I ran the application and the tests on my own computer and checked the results against the requirements.
