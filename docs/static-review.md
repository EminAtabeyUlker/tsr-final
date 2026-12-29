# Static review

SE 342 Final Project, Emin Atabey Ülker, 29 December 2026

Method: informal review with a checklist. The code written with the LLM was read against the requirements, without running it.
Reviewed: version 1 of `src/service.js` and `database/schema.sql`, and the files of the new module (`src/alerts.js`, `public/app.js`).

SR-1 Is user input kept out of the SQL text?
Location: `src/service.js`, lines 60 to 82 and 122 to 125; `src/alerts.js`, lines 14 to 17.
Finding: no problem. Every user value is sent as a parameter ($1, $2), so input cannot change an SQL statement.

SR-2 Does the code accept and reject the same amounts as FR-03 and the database?
Location: `src/service.js` version 1, lines 101 and 102; `database/schema.sql`, line 66.
Finding: problem. The code only checks that the amount is above 0, but the column is NUMERIC(10,2) and rounds to two decimals. 0.001 passes the check in the code, becomes 0.00 in the database and is rejected there. The user would see a technical database message.
Action: TC-15 was written to check this. The test failed in version 1 and a defect was opened in Jira. In version 2 the amount is rounded before the check (line 102).

SR-3 Does the alert use the limit written in FR-09?
Location: `src/alerts.js`, lines 3 and 15; FR-09 and A-07 in `docs/requirements.md`.
Finding: no problem. The limit is 3 and the comparison is >=, so exactly 3 days is included and 2 days is not. TC-10 and TC-11 test both sides.

SR-4 Can a decision be saved only halfway?
Location: `src/service.js`, lines 20 to 33 and 116 to 129.
Finding: no problem. The quote and the request are updated in one transaction. If the second update fails, the first one is rolled back.

SR-5 Is text from the user shown safely on the page?
Location: `public/app.js`, lines 23 to 28 and 114 to 121.
Finding: no problem. Text is written with textContent, so HTML typed by a user is shown as plain text.
