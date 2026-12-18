-- Demo data for an EMPTY database. Dates are relative to the day this script runs (CURDATE()).
-- The application loads this automatically on first start when every table is empty.
-- It can also be run by hand in MySQL Workbench after schema.sql. All people/contacts are fictitious.

INSERT INTO room_type (room_type_id, type_name, description, base_rate, max_occupancy) VALUES
  (1, 'Standard',    'Queen bed, work desk, courtyard view',        2500.00, 2),
  (2, 'Deluxe',      'King bed, sitting area, upper floors',        3800.00, 3),
  (3, 'Family Room', 'Two double beds, space for children',         5200.00, 5),
  (4, 'Suite',       'Separate living room, king bed, bathtub',     7500.00, 4);

INSERT INTO room (room_id, room_number, floor_no, room_type_id, room_status, active) VALUES
  (1,  '101', 1, 1, 'OCCUPIED',       1),
  (2,  '102', 1, 1, 'READY',          1),
  (3,  '103', 1, 1, 'CLEANING',       1),
  (4,  '104', 1, 3, 'READY',          1),
  (5,  '201', 2, 2, 'OCCUPIED',       1),
  (6,  '202', 2, 2, 'READY',          1),
  (7,  '203', 2, 2, 'OUT_OF_SERVICE', 1),
  (8,  '204', 2, 3, 'READY',          1),
  (9,  '301', 3, 4, 'OCCUPIED',       1),
  (10, '302', 3, 4, 'READY',          1),
  (11, '303', 3, 2, 'CLEANING',       1),
  (12, '304', 3, 1, 'OUT_OF_SERVICE', 0);

INSERT INTO guest (guest_id, guest_code, full_name, phone, email, address, identity_type, identity_reference) VALUES
  (1, 'G-0001', 'Aarav Mehta',     '9000000001', 'aarav.mehta@example.com',     '12 Lake Road, Pune',        'PASSPORT',        'X0000001'),
  (2, 'G-0002', 'Priya Nair',      '9000000002', 'priya.nair@example.com',      '45 Hill Street, Kochi',     'NATIONAL_ID',     'ID-000002'),
  (3, 'G-0003', 'Rohan Das',       '9000000003', 'rohan.das@example.com',       '8 Park Avenue, Kolkata',    'DRIVING_LICENSE', 'DL-000003'),
  (4, 'G-0004', 'Sneha Kulkarni',  '9000000004', NULL,                          NULL,                        'NATIONAL_ID',     'ID-000004'),
  (5, 'G-0005', 'Imran Sheikh',    '9000000005', 'imran.sheikh@example.com',    '22 Market Lane, Hyderabad', 'PASSPORT',        'X0000005'),
  (6, 'G-0006', 'Lakshmi Iyer',    '9000000006', 'lakshmi.iyer@example.com',    NULL,                        'OTHER',           'REF-000006');

INSERT INTO reservation (reservation_id, reservation_number, guest_id, room_id, check_in_date, check_out_date, guest_count, booking_status, total_amount) VALUES
  (1, 'RSV-SEED-0001', 1, 1,  CURDATE() - INTERVAL 1 DAY,  CURDATE() + INTERVAL 2 DAY,  2, 'CHECKED_IN',  7500.00),
  (2, 'RSV-SEED-0002', 2, 5,  CURDATE() - INTERVAL 2 DAY,  CURDATE(),                   2, 'CHECKED_IN',  7600.00),
  (3, 'RSV-SEED-0003', 3, 9,  CURDATE() - INTERVAL 1 DAY,  CURDATE() + INTERVAL 2 DAY,  3, 'CHECKED_IN',  22500.00),
  (4, 'RSV-SEED-0004', 4, 2,  CURDATE() + INTERVAL 1 DAY,  CURDATE() + INTERVAL 3 DAY,  2, 'CONFIRMED',   5000.00),
  (5, 'RSV-SEED-0005', 5, 6,  CURDATE(),                   CURDATE() + INTERVAL 2 DAY,  2, 'CONFIRMED',   7600.00),
  (6, 'RSV-SEED-0006', 6, 8,  CURDATE() + INTERVAL 5 DAY,  CURDATE() + INTERVAL 8 DAY,  4, 'CONFIRMED',   15600.00),
  (7, 'RSV-SEED-0007', 1, 3,  CURDATE() - INTERVAL 2 DAY,  CURDATE(),                   2, 'CHECKED_OUT', 5000.00),
  (8, 'RSV-SEED-0008', 3, 11, CURDATE() - INTERVAL 3 DAY,  CURDATE() - INTERVAL 1 DAY,  2, 'CHECKED_OUT', 7600.00),
  (9, 'RSV-SEED-0009', 2, 2,  CURDATE() - INTERVAL 10 DAY, CURDATE() - INTERVAL 8 DAY,  2, 'CANCELLED',   5000.00);

INSERT INTO housekeeping_task (task_id, room_id, reservation_id, task_date, task_type, assigned_to, task_status, remarks) VALUES
  (1, 3,  7,    CURDATE(),                  'CHECKOUT_CLEANING', 'Meera', 'IN_PROGRESS', 'Turnover after check-out of RSV-SEED-0007'),
  (2, 11, 8,    CURDATE() - INTERVAL 1 DAY, 'CHECKOUT_CLEANING', NULL,    'PENDING',     'Turnover after check-out of RSV-SEED-0008. Not yet assigned'),
  (3, 2,  NULL, CURDATE(),                  'DEEP_CLEANING',     'Ravi',  'PENDING',     'Deep clean before the next arrival'),
  (4, 7,  NULL, CURDATE(),                  'INSPECTION',        'Ravi',  'PENDING',     'AC fault - inspect before returning the room to service'),
  (5, 1,  NULL, CURDATE(),                  'DAILY_CLEANING',    'Meera', 'PENDING',     'Stay-over service'),
  (6, 8,  NULL, CURDATE() - INTERVAL 2 DAY, 'DEEP_CLEANING',     'Meera', 'COMPLETED',   'Completed during a quiet period');
