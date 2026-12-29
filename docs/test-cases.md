# Test cases

SE 342 Final Project, Emin Atabey Ülker, 29 December 2026

The expected results below were written before the tests were run. TC-01 to TC-09 and TC-15 test the existing functions and are in `tests/existing.test.js`. TC-10 to TC-14 test the alert module and are in `tests/alerts.test.js`. Before every test, schema.sql and seed.sql are loaded again, so all tests have the same starting data. Actual results are in the files in `outputs/`.

| ID | Requirement | Type | Precondition | Test data | Steps | Expected result |
|---|---|---|---|---|---|---|
| TC-01 | FR-01 | Normal, integration, regression | Demo data loaded (schema.sql, seed.sql), 10 requests exist | Customer 1, Acer Swift 3, serial ACR-SW3-0011, problem "Screen stays black after start" | Send the new request form | Request 11 is saved in the database with status NEW |
| TC-02 | FR-01 | Boundary, negative, regression | Demo data loaded (schema.sql, seed.sql) | Problem text of 9 and of 10 characters | Send the form with 9 characters, then with 10 | 9: rejected with "Problem description must have at least 10 characters". 10: accepted |
| TC-03 | FR-02 | Negative, integration, regression | Request 1 is NEW. Staff 1 is a coordinator | technicianId = 1 | Assign staff 1 to request 1 | Rejected with "Staff 1 is not a technician". Request 1 stays NEW |
| TC-04 | FR-03 | Boundary, negative, regression | Request 2 is ASSIGNED | Amount 0 and amount 0.01 | Create a quote with 0, then with 0.01 | 0: rejected with "Quote amount must be greater than zero". 0.01: accepted, request becomes QUOTED |
| TC-05 | FR-05 | Negative, integration, regression | Request 3 is QUOTED, its quote is PENDING | Request 3 | Start the repair of request 3 | Rejected with "Status change from QUOTED to IN_REPAIR is not allowed". Request 3 stays QUOTED |
| TC-06 | FR-04 | Normal, negative, regression | Request 3 is QUOTED, its quote is PENDING | Decision DECLINED, then ACCEPTED | Decline the quote, then try to accept it | Request becomes CLOSED_DECLINED with a closing time. The second decision is rejected |
| TC-07 | FR-01 to FR-06 | Integration, regression | Demo data loaded (schema.sql, seed.sql) | New request, technician 2, amount 1500 | Open, assign, quote, accept, start, complete, deliver | Status in the database after each step: NEW, ASSIGNED, QUOTED, APPROVED, IN_REPAIR, REPAIRED, DELIVERED |
| TC-08 | FR-07 | Normal, regression | Demo data loaded (schema.sql, seed.sql) | Technician Ahmet Yilmaz | List his open requests | Requests 7, 5, 3 and 2 in this order. Delivered request 8 is not listed |
| TC-09 | FR-08 | Normal, regression | Demo data loaded (schema.sql, seed.sql) | None | List the quotes awaiting a decision | Quotes of requests 3, 4 and 10, oldest first |
| TC-10 | FR-09 | Boundary, new module | The quote of request 3 is PENDING | Quote created 3 days ago | Read the alert | Count is 1. Request 3, Burak Sahin, 1450.00 TL, waiting 3 days |
| TC-11 | FR-09 | Boundary, new module | The quote of request 3 is PENDING | Quote created 2 days ago | Read the alert | Count is 0 and the list is empty, so no alert is shown |
| TC-12 | FR-10 | Integration, new module | Request 3 is in the alert | Decision ACCEPTED | Accept the quote of request 3, read the alert again | The alert no longer contains request 3 |
| TC-13 | FR-10 | Negative, new module | The quote of request 9 is DECLINED | Quote created 30 days ago | Read the alert | Request 9 is not in the alert |
| TC-14 | FR-10 | Invalid input, new module | Request 3 is in the alert | Decision "MAYBE" | Send the invalid decision, read the alert again | Rejected with "Decision must be ACCEPTED or DECLINED". Request 3 stays in the alert |
| TC-15 | FR-03 | Boundary, invalid input, regression | Request 2 is ASSIGNED | Amount 0.001 | Create a quote with 0.001 | Rejected with "Quote amount must be greater than zero". Request 2 stays ASSIGNED |
