-- Technical Service and Repair Tracking System
-- schema.sql: creates the types, tables, constraints and one trigger.
-- Same schema as the midterm. Loaded by: npm run setup
-- Database engine: PostgreSQL 16 or newer

-- Lets the file run again on the same database during development.
DROP TABLE IF EXISTS quote, service_request, device, staff, customer CASCADE;
DROP FUNCTION IF EXISTS check_request_rules() CASCADE;
DROP TYPE IF EXISTS staff_role, request_status, quote_status CASCADE;

-- Status values
CREATE TYPE staff_role AS ENUM ('COORDINATOR', 'TECHNICIAN');

-- Open: NEW, ASSIGNED, QUOTED, APPROVED, IN_REPAIR, REPAIRED
-- Closed: DELIVERED, CLOSED_DECLINED
CREATE TYPE request_status AS ENUM (
    'NEW', 'ASSIGNED', 'QUOTED', 'APPROVED',
    'IN_REPAIR', 'REPAIRED', 'DELIVERED', 'CLOSED_DECLINED'
);

CREATE TYPE quote_status AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- Tables
CREATE TABLE customer (
    customer_id  SERIAL PRIMARY KEY,
    full_name    VARCHAR(100) NOT NULL,
    phone        VARCHAR(20)  NOT NULL
);

CREATE TABLE staff (
    staff_id   SERIAL PRIMARY KEY,
    full_name  VARCHAR(100) NOT NULL,
    email      VARCHAR(120) NOT NULL UNIQUE,
    role       staff_role   NOT NULL
);

CREATE TABLE device (
    device_id    SERIAL PRIMARY KEY,
    customer_id  INT NOT NULL REFERENCES customer(customer_id),
    device_type  VARCHAR(40) NOT NULL,
    brand        VARCHAR(40) NOT NULL,
    model        VARCHAR(60) NOT NULL,
    serial_no    VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE service_request (
    request_id           SERIAL PRIMARY KEY,
    device_id            INT NOT NULL REFERENCES device(device_id),
    technician_id        INT REFERENCES staff(staff_id),
    problem_description  TEXT NOT NULL CHECK (length(problem_description) >= 10),
    status               request_status NOT NULL DEFAULT 'NEW',
    created_at           TIMESTAMP NOT NULL DEFAULT now(),
    assigned_at          TIMESTAMP,
    closed_at            TIMESTAMP,
    -- FR-02: after NEW, a request always has a technician
    CONSTRAINT chk_assigned CHECK (
        status = 'NEW' OR (technician_id IS NOT NULL AND assigned_at IS NOT NULL)
    )
);

-- A-01: one quote per request (UNIQUE request_id)
CREATE TABLE quote (
    quote_id     SERIAL PRIMARY KEY,
    request_id   INT NOT NULL UNIQUE REFERENCES service_request(request_id),
    diagnosis    TEXT NOT NULL,
    amount       NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    status       quote_status NOT NULL DEFAULT 'PENDING',
    created_at   TIMESTAMP NOT NULL DEFAULT now(),
    decided_at   TIMESTAMP
);

-- Indexes for the two queries (NFR-01)
CREATE INDEX ix_request_technician ON service_request (technician_id, status);
CREATE INDEX ix_quote_status ON quote (status);

-- Trigger: rules a foreign key or CHECK cannot express (FR-02, FR-05)
CREATE FUNCTION check_request_rules() RETURNS trigger AS $$
DECLARE
    q_status quote_status;
BEGIN
    -- FR-02: only a technician can be assigned
    IF NEW.technician_id IS NOT NULL AND
       (SELECT role FROM staff WHERE staff_id = NEW.technician_id) <> 'TECHNICIAN' THEN
        RAISE EXCEPTION 'Staff % is not a technician', NEW.technician_id;
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.status <> OLD.status THEN
        -- Only these status changes are allowed
        IF NOT (
            (OLD.status = 'NEW'       AND NEW.status = 'ASSIGNED') OR
            (OLD.status = 'ASSIGNED'  AND NEW.status = 'QUOTED') OR
            (OLD.status = 'QUOTED'    AND NEW.status IN ('APPROVED', 'CLOSED_DECLINED')) OR
            (OLD.status = 'APPROVED'  AND NEW.status = 'IN_REPAIR') OR
            (OLD.status = 'IN_REPAIR' AND NEW.status = 'REPAIRED') OR
            (OLD.status = 'REPAIRED'  AND NEW.status = 'DELIVERED')
        ) THEN
            RAISE EXCEPTION 'Status change from % to % is not allowed', OLD.status, NEW.status;
        END IF;

        -- FR-05: no repair before the quote is accepted
        SELECT status INTO q_status FROM quote WHERE request_id = NEW.request_id;
        IF NEW.status = 'APPROVED' AND q_status IS DISTINCT FROM 'ACCEPTED' THEN
            RAISE EXCEPTION 'Repair cannot start: the quote of request % is not accepted', NEW.request_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_request_rules
BEFORE INSERT OR UPDATE ON service_request
FOR EACH ROW EXECUTE FUNCTION check_request_rules();
