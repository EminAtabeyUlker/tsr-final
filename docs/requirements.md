# Requirements: Technical Service and Repair Tracking System

SE 342 Final Project, Emin Atabey Ülker, 29 December 2026

This is the midterm document with the final changes: FR-09, FR-10, A-07, A-08 and the scope.

## 1. Scope

The system tracks a faulty device from the moment a customer opens a service request until the device is returned to the customer, or until the request is closed because the customer declined the quote.

In scope: a working web application with a PostgreSQL database for FR-01 to FR-10, static review and dynamic tests.

Out of scope: login, payment, spare part stock, warranty and notifications by e-mail or SMS.

Actors: Customer, Service Coordinator, Technician.

## 2. Assumptions

- A-01: A service request has at most one quote. If the customer declines it, the request closes. A new problem needs a new request.
- A-02: A customer can have several devices, and a device can have several requests over time.
- A-03: Customer actions can be entered by the customer or by staff at the counter.
- A-04: The technician inspects the device while the request is ASSIGNED. The result of the inspection is written as the diagnosis in the quote.
- A-05: Request statuses are NEW, ASSIGNED, QUOTED, APPROVED, IN_REPAIR, REPAIRED, DELIVERED and CLOSED_DECLINED. The first six are open. DELIVERED and CLOSED_DECLINED are closed.
- A-06: Amounts are in Turkish lira with two decimals.
- A-07: Waiting time is counted in calendar days, from the date of the quote to today.
- A-08: The application has no login. It runs on one computer at the service counter.

## 3. Functional requirements

FR-01 Open a service request
The system shall let a customer open a service request with the device details (type, brand, model, serial number) and a problem description of at least 10 characters. A new request has status NEW.
Acceptance: the new request is saved with status NEW. A description shorter than 10 characters is rejected.

FR-02 Assign a technician
The system shall let the service coordinator assign a NEW request to one staff member with the TECHNICIAN role. The status becomes ASSIGNED and the assignment time is saved.
Acceptance: assigning a technician gives status ASSIGNED. Assigning a coordinator as technician is rejected.

FR-03 Prepare a quote
The system shall let the assigned technician create one quote with a diagnosis and an amount greater than zero. The quote status is PENDING and the request status becomes QUOTED.
Acceptance: a quote with amount 0 is rejected. A second quote for the same request is rejected.

FR-04 Customer decision
The system shall let the customer accept or decline a PENDING quote and save the decision time. If accepted, the request becomes APPROVED. If declined, the request becomes CLOSED_DECLINED and its closing time is saved.
Acceptance: after the decision, the quote and the request have the matching statuses.

FR-05 No repair before acceptance
The system shall not allow a request to become APPROVED unless its quote is ACCEPTED, and shall allow IN_REPAIR only after APPROVED.
Acceptance: approving a request whose quote is PENDING or DECLINED fails with an error.

FR-06 Complete the repair and deliver
The system shall let the technician change an IN_REPAIR request to REPAIRED, and let the coordinator change a REPAIRED request to DELIVERED and save the closing time.
Acceptance: the statuses follow the order IN_REPAIR, REPAIRED, DELIVERED. Skipping a step is rejected.

FR-07 Open requests of a technician
The system shall list the open requests of a selected technician with request number, customer, device, status and creation time, oldest first.
Acceptance: with the demo data, the list for Ahmet Yilmaz shows requests 7, 5, 3 and 2. Delivered request 8 is not shown.

FR-08 Quotes awaiting a decision
The system shall list all PENDING quotes with the customer's name and phone, the amount and the quote date, oldest first.
Acceptance: with the demo data, the list shows the quotes of requests 3, 4 and 10.

FR-09 Alert for overdue quotes (new in the final)
The system shall show an alert in the application when at least one PENDING quote has waited 3 calendar days or more. The alert shows the number of these quotes and, for each one, the request number, customer, phone, amount and waiting days. If there is no such quote, no alert is shown.
Acceptance: a quote that has waited 3 days is in the alert. A quote that has waited 2 days is not.

FR-10 Re-evaluate the alert (new in the final)
The system shall evaluate the alert again from the database when the page is opened and after every saved change. An ACCEPTED or DECLINED quote is never in the alert.
Acceptance: after the customer accepts the only overdue quote, the alert disappears without reloading the page.

## 4. Non-functional requirements

NFR-01 Performance
Each of the two list queries (FR-07, FR-08) shall return in under 2 seconds with 10,000 service requests in the database.
Verification: generate 10,000 requests and run both queries with EXPLAIN ANALYZE.

NFR-02 Data integrity
The database shall reject 100% of the rule violations in FR-02, FR-03 and FR-05, even when data is written with plain SQL.
Verification: TC-03, TC-04, TC-05 and TC-15 try to break these rules and must be rejected.

NFR-03 Installability
schema.sql and seed.sql shall run on an empty PostgreSQL 16 database without any error, in under 10 seconds.
Verification: npm run setup loads the two files.

## 5. Traceability

FR-01: Use Case "Open Service Request" and "Register Device"; Sequence messages 1-4; tables DEVICE and SERVICE_REQUEST.
FR-02: Use Case "Assign Technician"; Sequence messages 5-7; technician_id and the role check in the trigger.
FR-03: Use Case "Inspect Device and Prepare Quote"; Sequence messages 10-12; table QUOTE, amount > 0, UNIQUE request_id.
FR-04: Use Case "Accept Quote" and "Decline Quote"; Sequence alt fragment; quote status and decided_at.
FR-05: Use Case "Start Repair" and "Check Quote Is Accepted"; Sequence note; status rules in the trigger.
FR-06: Use Case "Complete Repair" and "Record Delivery"; request status and closed_at.
FR-07: Use Case "View My Open Requests"; Sequence messages 8-9; Query 1.
FR-08: Use Case "View Pending Quotes"; Query 2.
FR-09: Use Case "View Overdue Quote Alert"; src/alerts.js; loadAlerts in public/app.js.
FR-10: Use Case "View Overdue Quote Alert"; src/alerts.js; refresh in public/app.js.

The ERD and the tables did not change. The alert is calculated from quote.status and quote.created_at, which already exist.
