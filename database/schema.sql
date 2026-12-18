-- Hotel Room Reservation and Housekeeping System
-- MySQL 8 / InnoDB. Idempotent: runs on every application start (CREATE TABLE IF NOT EXISTS).
-- Relationships:
--   room_type 1 --- * room                (mandatory)
--   guest     1 --- * reservation         (mandatory)
--   room      1 --- * reservation         (mandatory)
--   room      1 --- * housekeeping_task   (mandatory)
--   reservation 0..1 --- * housekeeping_task (optional)

CREATE TABLE IF NOT EXISTS room_type (
  room_type_id   BIGINT        NOT NULL AUTO_INCREMENT,
  type_name      VARCHAR(60)   NOT NULL,
  description    VARCHAR(500)  NULL,
  base_rate      DECIMAL(10,2) NOT NULL,
  max_occupancy  INT           NOT NULL,
  PRIMARY KEY (room_type_id),
  CONSTRAINT uq_room_type_name UNIQUE (type_name),
  CONSTRAINT ck_room_type_rate CHECK (base_rate > 0),
  CONSTRAINT ck_room_type_occupancy CHECK (max_occupancy BETWEEN 1 AND 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS room (
  room_id       BIGINT      NOT NULL AUTO_INCREMENT,
  room_number   VARCHAR(10) NOT NULL,
  floor_no      INT         NOT NULL,
  room_type_id  BIGINT      NOT NULL,
  room_status   VARCHAR(20) NOT NULL DEFAULT 'READY',
  active        TINYINT(1)  NOT NULL DEFAULT 1,
  PRIMARY KEY (room_id),
  CONSTRAINT uq_room_number UNIQUE (room_number),
  CONSTRAINT fk_room_room_type FOREIGN KEY (room_type_id) REFERENCES room_type (room_type_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT ck_room_floor CHECK (floor_no BETWEEN 0 AND 100),
  CONSTRAINT ck_room_status CHECK (room_status IN ('READY','OCCUPIED','CLEANING','OUT_OF_SERVICE')),
  KEY idx_room_status (room_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS guest (
  guest_id            BIGINT       NOT NULL AUTO_INCREMENT,
  guest_code          VARCHAR(20)  NOT NULL,
  full_name           VARCHAR(100) NOT NULL,
  phone               VARCHAR(20)  NOT NULL,
  email               VARCHAR(120) NULL,
  address             VARCHAR(255) NULL,
  identity_type       VARCHAR(20)  NOT NULL,
  identity_reference  VARCHAR(50)  NOT NULL,
  PRIMARY KEY (guest_id),
  CONSTRAINT uq_guest_code UNIQUE (guest_code),
  CONSTRAINT ck_guest_identity_type CHECK (identity_type IN ('PASSPORT','NATIONAL_ID','DRIVING_LICENSE','OTHER')),
  KEY idx_guest_name (full_name),
  KEY idx_guest_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reservation (
  reservation_id      BIGINT        NOT NULL AUTO_INCREMENT,
  reservation_number  VARCHAR(30)   NOT NULL,
  guest_id            BIGINT        NOT NULL,
  room_id             BIGINT        NOT NULL,
  check_in_date       DATE          NOT NULL,
  check_out_date      DATE          NOT NULL,
  guest_count         INT           NOT NULL,
  booking_status      VARCHAR(20)   NOT NULL DEFAULT 'CONFIRMED',
  total_amount        DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (reservation_id),
  CONSTRAINT uq_reservation_number UNIQUE (reservation_number),
  CONSTRAINT fk_reservation_guest FOREIGN KEY (guest_id) REFERENCES guest (guest_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_reservation_room FOREIGN KEY (room_id) REFERENCES room (room_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT ck_reservation_dates CHECK (check_out_date > check_in_date),
  CONSTRAINT ck_reservation_guests CHECK (guest_count BETWEEN 1 AND 10),
  CONSTRAINT ck_reservation_amount CHECK (total_amount >= 0),
  CONSTRAINT ck_reservation_status CHECK (booking_status IN ('CONFIRMED','CHECKED_IN','CHECKED_OUT','CANCELLED')),
  KEY idx_reservation_room_dates (room_id, check_in_date, check_out_date),
  KEY idx_reservation_guest (guest_id),
  KEY idx_reservation_status (booking_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS housekeeping_task (
  task_id         BIGINT       NOT NULL AUTO_INCREMENT,
  room_id         BIGINT       NOT NULL,
  reservation_id  BIGINT       NULL,
  task_date       DATE         NOT NULL,
  task_type       VARCHAR(20)  NOT NULL,
  assigned_to     VARCHAR(80)  NULL,
  task_status     VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
  remarks         VARCHAR(500) NULL,
  PRIMARY KEY (task_id),
  CONSTRAINT fk_task_room FOREIGN KEY (room_id) REFERENCES room (room_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_task_reservation FOREIGN KEY (reservation_id) REFERENCES reservation (reservation_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT ck_task_type CHECK (task_type IN ('CHECKOUT_CLEANING','DAILY_CLEANING','DEEP_CLEANING','INSPECTION')),
  CONSTRAINT ck_task_status CHECK (task_status IN ('PENDING','IN_PROGRESS','COMPLETED')),
  KEY idx_task_status_date (task_status, task_date),
  KEY idx_task_room (room_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
