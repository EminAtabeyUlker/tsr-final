-- seed.sql: demo data. Loaded after schema.sql by: npm run setup
-- All people and phone numbers are invented. Dates are relative to today,
-- so the waiting times are the same on every day the file is loaded.
-- Requests start as NEW and then move through the workflow step by step,
-- so every row passes the same trigger checks a real request would.

INSERT INTO staff (full_name, email, role) VALUES
('Selin Kaya',    'selin.kaya@fixit.local',    'COORDINATOR'),  -- staff 1
('Ahmet Yilmaz',  'ahmet.yilmaz@fixit.local',  'TECHNICIAN'),   -- staff 2
('Mert Demir',    'mert.demir@fixit.local',    'TECHNICIAN'),   -- staff 3
('Zeynep Arslan', 'zeynep.arslan@fixit.local', 'TECHNICIAN');   -- staff 4

INSERT INTO customer (full_name, phone) VALUES
('Ayse Celik',   '0500 000 00 01'),  -- customer 1
('Burak Sahin',  '0500 000 00 02'),  -- customer 2
('Cem Ozturk',   '0500 000 00 03'),  -- customer 3
('Deniz Aydin',  '0500 000 00 04'),  -- customer 4
('Elif Korkmaz', '0500 000 00 05'),  -- customer 5
('Fatih Polat',  '0500 000 00 06');  -- customer 6

INSERT INTO device (customer_id, device_type, brand, model, serial_no) VALUES
(1, 'Laptop',     'Lenovo',  'ThinkPad E14',  'LNV-E14-0001'),  -- device 1
(1, 'Phone',      'Samsung', 'Galaxy S23',    'SMS-S23-0002'),  -- device 2
(2, 'Laptop',     'HP',      'Pavilion 15',   'HPP-15-0003'),   -- device 3
(3, 'Tablet',     'Apple',   'iPad Air',      'APL-IPA-0004'),  -- device 4
(4, 'Phone',      'Xiaomi',  'Redmi Note 13', 'XMI-RN13-0005'), -- device 5
(4, 'Desktop',    'Asus',    'ExpertCenter',  'ASU-EC-0006'),   -- device 6
(5, 'Laptop',     'Dell',    'Inspiron 14',   'DEL-I14-0007'),  -- device 7
(5, 'Printer',    'Canon',   'PIXMA G3410',   'CAN-G34-0008'),  -- device 8
(6, 'Phone',      'Apple',   'iPhone 13',     'APL-IP13-0009'), -- device 9
(6, 'Smartwatch', 'Huawei',  'Watch GT 4',    'HUA-GT4-0010');  -- device 10

-- Step 1 (FR-01): customers open requests 1-10, all start as NEW
INSERT INTO service_request (device_id, problem_description, created_at) VALUES
(1,  'Laptop does not power on after a liquid spill', CURRENT_DATE - 1 + TIME '09:10'),
(2,  'Screen is cracked and touch does not respond',  CURRENT_DATE - 2 + TIME '10:00'),
(3,  'Fan makes loud noise and laptop overheats',     CURRENT_DATE - 4 + TIME '11:30'),
(4,  'Battery drains in less than two hours',         CURRENT_DATE - 3 + TIME '14:00'),
(5,  'Phone does not charge with any cable',          CURRENT_DATE - 5 + TIME '09:45'),
(6,  'Computer restarts randomly during use',         CURRENT_DATE - 6 + TIME '16:20'),
(7,  'Keyboard keys stopped working after a drop',    CURRENT_DATE - 7 + TIME '13:00'),
(8,  'Printer pulls paper but prints blank pages',    CURRENT_DATE - 8 + TIME '10:15'),
(9,  'Rear camera shows a black image',               CURRENT_DATE - 7 + TIME '15:40'),
(10, 'Watch does not pair with the phone anymore',    CURRENT_DATE - 2 + TIME '12:30');

-- Step 2 (FR-02): the coordinator assigns requests 2-10 (request 1 stays NEW)
-- Ahmet Yilmaz (2): requests 2, 3, 5, 7, 8   Mert Demir (3): 4, 6, 9   Zeynep Arslan (4): 10
UPDATE service_request
SET status = 'ASSIGNED',
    technician_id = CASE
        WHEN request_id IN (2, 3, 5, 7, 8) THEN 2
        WHEN request_id IN (4, 6, 9)       THEN 3
        ELSE 4 END,
    assigned_at = created_at + INTERVAL '2 hours'
WHERE request_id BETWEEN 2 AND 10;

-- Step 3 (FR-03): technicians prepare quotes for requests 3-10 (request 2 is still being inspected)
INSERT INTO quote (request_id, diagnosis, amount, created_at) VALUES
(3,  'Fan replacement and thermal paste',   1450.00, CURRENT_DATE - 3 + TIME '09:30'),
(4,  'Battery replacement',                 2800.00, CURRENT_DATE - 2 + TIME '12:00'),
(5,  'Charging port replacement',            950.00, CURRENT_DATE - 4 + TIME '08:00'),
(6,  'Power supply replacement',            1750.00, CURRENT_DATE - 5 + TIME '14:00'),
(7,  'Keyboard replacement',                1200.00, CURRENT_DATE - 6 + TIME '11:00'),
(8,  'Print head cleaning',                  600.00, CURRENT_DATE - 7 + TIME '08:00'),
(9,  'Camera module replacement',           3900.00, CURRENT_DATE - 6 + TIME '13:00'),
(10, 'Bluetooth antenna repair',             850.00, CURRENT_DATE - 1 + TIME '10:30');

UPDATE service_request SET status = 'QUOTED' WHERE request_id BETWEEN 3 AND 10;

-- Step 4 (FR-04): customer decisions. Quotes of requests 3, 4 and 10 are still PENDING.
UPDATE quote SET status = 'ACCEPTED', decided_at = created_at + INTERVAL '5 hours'
WHERE request_id IN (5, 6, 7, 8);
UPDATE quote SET status = 'DECLINED', decided_at = created_at + INTERVAL '3 hours'
WHERE request_id = 9;

UPDATE service_request SET status = 'APPROVED' WHERE request_id IN (5, 6, 7, 8);
UPDATE service_request SET status = 'CLOSED_DECLINED', closed_at = CURRENT_DATE - 6 + TIME '16:00'
WHERE request_id = 9;

-- Step 5 (FR-05, FR-06): repairs and delivery
UPDATE service_request SET status = 'IN_REPAIR' WHERE request_id IN (6, 7, 8);
UPDATE service_request SET status = 'REPAIRED'  WHERE request_id IN (7, 8);
UPDATE service_request SET status = 'DELIVERED', closed_at = CURRENT_DATE - 5 + TIME '17:00'
WHERE request_id = 8;
