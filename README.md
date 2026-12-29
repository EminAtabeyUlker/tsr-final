# Technical Service and Repair Tracking System

SE 342 Software Validation and Testing, final project. Emin Atabey Ülker.

Version 1: the midterm functions FR-01 to FR-08 as a working application with a PostgreSQL database.

## Run

1. Install Node.js 22 or newer and PostgreSQL 16 or newer.
2. Copy `.env.example` to `.env` and write your own PostgreSQL password.
3. `npm install`
4. `npm run setup` creates the database `tsr_final` with demo data.
5. `npm start`, then open http://localhost:3000

`npm run test:before` runs the tests of the existing functions.
