-- =====================================================================================
-- CIABOC Visitor Management System - complete database schema (current version)
--
-- Consolidated equivalent of the Flyway migrations V1-V10 in
-- backend/src/main/resources/db/migration. Use it for review, documentation or a
-- manual installation.
--
-- NOTE: normally you do NOT run this file. Create the empty database with
-- create-database.sql and start the backend: Flyway builds the schema itself.
-- If you do install it manually, Flyway must then be baselined (spring.flyway.baseline-
-- on-migrate=true with baseline-version 10), otherwise it refuses a non-empty schema.
-- =====================================================================================

-- Trigram index support for fast "contains" searches on names and ID numbers.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ------------------------------------------------------------------ users
CREATE TABLE app_user (
    id             BIGSERIAL    PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL,
    password_hash  VARCHAR(100) NOT NULL,                -- BCrypt hash, never plain text
    full_name      VARCHAR(150) NOT NULL,
    role           VARCHAR(30)  NOT NULL CHECK (role IN ('ADMIN', 'RECEPTIONIST', 'VEHICLE_MANAGER')),
    enabled        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    security_stamp BIGINT       NOT NULL DEFAULT 0,      -- bumped on username/role/enabled/password change; signs out sessions
    updated_at     TIMESTAMPTZ
);
CREATE UNIQUE INDEX ux_app_user_username ON app_user (lower(username));

-- ------------------------------------------------------------------ reference data
-- Maintained in the application under Administration. active = FALSE hides a row from the
-- registration form; rows used by past visits are never deleted.

-- Purposes of Visit
CREATE TABLE purposes_of_visit (
    id                BIGSERIAL    PRIMARY KEY,
    category_name     VARCHAR(120) NOT NULL,
    active            BOOLEAN      NOT NULL DEFAULT TRUE,
    requires_details  BOOLEAN      NOT NULL DEFAULT FALSE  -- TRUE for "Other": purpose typed manually
);
CREATE UNIQUE INDEX ux_purposes_of_visit_name ON purposes_of_visit (lower(category_name));

-- Departments
CREATE TABLE departments (
    id               BIGSERIAL    PRIMARY KEY,
    department_name  VARCHAR(120) NOT NULL,
    active           BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX ux_departments_name ON departments (lower(department_name));

-- Persons to Meet
CREATE TABLE persons_to_meet (
    id             BIGSERIAL    PRIMARY KEY,
    full_name      VARCHAR(150) NOT NULL,
    department_id  BIGINT       NOT NULL REFERENCES departments (id),
    designation    VARCHAR(120),
    active         BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE INDEX ix_persons_to_meet_department ON persons_to_meet (department_id) WHERE active;

-- Custody Items (quick-add suggestions; custody records store the item name as text)
CREATE TABLE custody_items (
    id         BIGSERIAL    PRIMARY KEY,
    item_name  VARCHAR(100) NOT NULL,
    active     BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX ux_custody_items_name ON custody_items (lower(item_name));

-- ------------------------------------------------------------------ visitors (one row per visit)
CREATE TABLE visitor (
    id                     BIGSERIAL    PRIMARY KEY,
    visitor_reference      VARCHAR(20)  NOT NULL UNIQUE,  -- VIS-yyyymmdd-nnnn
    full_name              VARCHAR(150) NOT NULL,
    identification_number  VARCHAR(20)  NOT NULL,         -- normalised NIC / passport number
    address                VARCHAR(300) NOT NULL,
    date_of_birth          DATE,                          -- decoded from the NIC; NULL for passports
    phone_number           VARCHAR(20)  NOT NULL,
    email                  VARCHAR(150),
    gender                 VARCHAR(10)  NOT NULL CHECK (gender IN ('MALE', 'FEMALE')),
    category_id            BIGINT       NOT NULL REFERENCES purposes_of_visit (id),
    department_id          BIGINT       REFERENCES departments (id),      -- optional
    person_to_meet_id      BIGINT       REFERENCES persons_to_meet (id),  -- optional
    check_in_time          TIMESTAMPTZ  NOT NULL,                         -- set by the server
    check_out_time         TIMESTAMPTZ,                                   -- set by the server
    status                 VARCHAR(20)  NOT NULL CHECK (status IN ('INSIDE', 'CHECKED_OUT')),
    created_by             BIGINT       NOT NULL REFERENCES app_user (id),
    checked_out_by         BIGINT       REFERENCES app_user (id),
    created_at             TIMESTAMPTZ  NOT NULL,
    updated_at             TIMESTAMPTZ  NOT NULL,
    version                BIGINT       NOT NULL DEFAULT 0,                -- optimistic locking
    category_other         VARCHAR(150),                                  -- purpose typed under "Other"
    department_other       VARCHAR(150),                                  -- department typed manually
    person_to_meet_other   VARCHAR(150),                                  -- person typed manually
    CONSTRAINT ck_visitor_checkout CHECK (
        (status = 'INSIDE' AND check_out_time IS NULL) OR
        (status = 'CHECKED_OUT' AND check_out_time IS NOT NULL AND check_out_time >= check_in_time)
    ),
    CONSTRAINT ck_visitor_department_choice CHECK (department_id IS NULL OR department_other IS NULL),
    CONSTRAINT ck_visitor_person_choice     CHECK (person_to_meet_id IS NULL OR person_to_meet_other IS NULL)
);

-- Business rule: one active visit per identification number (safe under concurrent registrations).
CREATE UNIQUE INDEX ux_visitor_one_active_visit ON visitor (identification_number) WHERE status = 'INSIDE';

CREATE INDEX ix_visitor_identification       ON visitor (identification_number);
CREATE INDEX ix_visitor_identification_trgm  ON visitor USING gin (identification_number gin_trgm_ops);
CREATE INDEX ix_visitor_name_trgm            ON visitor USING gin (lower(full_name) gin_trgm_ops);
CREATE INDEX ix_visitor_check_in             ON visitor (check_in_time DESC);
CREATE INDEX ix_visitor_check_out            ON visitor (check_out_time) WHERE check_out_time IS NOT NULL;
CREATE INDEX ix_visitor_status               ON visitor (status);
CREATE INDEX ix_visitor_department           ON visitor (department_id);

-- ------------------------------------------------------------------ device custody
CREATE TABLE device_custody (
    id                BIGSERIAL    PRIMARY KEY,
    custody_reference VARCHAR(20)  NOT NULL UNIQUE,       -- CUS-yyyymmdd-nnnn
    visitor_id        BIGINT       NOT NULL REFERENCES visitor (id) ON DELETE RESTRICT,
    item_name         VARCHAR(100) NOT NULL,
    item_description  VARCHAR(300),
    token_number      VARCHAR(20),                        -- token issued at reception, typed in manually
    quantity          INTEGER      NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    collection_time   TIMESTAMPTZ  NOT NULL,
    release_time      TIMESTAMPTZ,
    custody_status    VARCHAR(20)  NOT NULL CHECK (custody_status IN ('PENDING_RELEASE', 'RELEASED')),
    collected_by      BIGINT       NOT NULL REFERENCES app_user (id),
    released_by       BIGINT       REFERENCES app_user (id),
    version           BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_custody_release CHECK (
        (custody_status = 'PENDING_RELEASE' AND release_time IS NULL AND released_by IS NULL) OR
        (custody_status = 'RELEASED' AND release_time IS NOT NULL AND released_by IS NOT NULL)
    )
);
CREATE INDEX ix_device_custody_visitor ON device_custody (visitor_id, custody_status);
CREATE INDEX ix_device_custody_pending ON device_custody (custody_status) WHERE custody_status = 'PENDING_RELEASE';

-- ------------------------------------------------------------------ identity card images
CREATE TABLE visitor_id_card_image (
    id            BIGSERIAL    PRIMARY KEY,
    visitor_id    BIGINT       NOT NULL REFERENCES visitor (id) ON DELETE RESTRICT,
    side          VARCHAR(5)   NOT NULL CHECK (side IN ('FRONT', 'BACK')),
    content_type  VARCHAR(30)  NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    size_bytes    INTEGER      NOT NULL CHECK (size_bytes BETWEEN 1 AND 3145728),
    image_data    BYTEA        NOT NULL,
    uploaded_at   TIMESTAMPTZ  NOT NULL,
    uploaded_by   BIGINT       NOT NULL REFERENCES app_user (id),
    CONSTRAINT ux_visitor_id_card_side UNIQUE (visitor_id, side)
);

-- ------------------------------------------------------------------ reference numbers
CREATE TABLE reference_counter (
    counter_name  VARCHAR(20) NOT NULL,                   -- 'VIS', 'CUS' or 'VEH'
    counter_date  DATE        NOT NULL,
    last_value    INTEGER     NOT NULL,
    PRIMARY KEY (counter_name, counter_date)
);

-- ------------------------------------------------------------------ audit trail (append-only)
CREATE TABLE audit_log (
    id           BIGSERIAL    PRIMARY KEY,
    event_time   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    username     VARCHAR(50),
    action       VARCHAR(50)  NOT NULL,
    entity_type  VARCHAR(50),
    entity_id    VARCHAR(50),
    details      VARCHAR(1000),
    ip_address   VARCHAR(45)
);
CREATE INDEX ix_audit_log_time   ON audit_log (event_time DESC);
CREATE INDEX ix_audit_log_entity ON audit_log (entity_type, entity_id);

-- =====================================================================================
-- Initial reference data
-- =====================================================================================
INSERT INTO purposes_of_visit (category_name, requires_details) VALUES
    ('Complaint Submission', FALSE),
    ('Statement / Inquiry', FALSE),
    ('Official Meeting', FALSE),
    ('Document Submission / Collection', FALSE),
    ('Legal Matter', FALSE),
    ('Interview / Recruitment', FALSE),
    ('Supplier / Service Provider', FALSE),
    ('Other', TRUE);

INSERT INTO departments (department_name) VALUES
    ('Investigation (Corruption) Division'),
    ('Court Affairs Division'),
    ('IT Division'),
    ('Internal Audit Division'),
    ('Policy, Planning & Training Division'),
    ('Assets and Liabilities Declaration Division'),
    ('Administration Division'),
    ('Prevention Division'),
    ('Finance Division'),
    ('Complaint Management Division'),
    ('Legal Division');

-- ROLE PLACEHOLDERS: replace with the actual officers before go-live.
INSERT INTO persons_to_meet (full_name, department_id, designation)
SELECT p.full_name, d.id, p.designation
FROM (VALUES
    ('Investigation (Corruption) Division', 'Director - Investigation',     'Director'),
    ('Investigation (Corruption) Division', 'Duty Investigating Officer',   'Investigating Officer'),
    ('Complaint Management Division',       'Complaints Officer',           'Complaints Officer'),
    ('Legal Division',                      'Director - Legal',             'Director'),
    ('Legal Division',                      'Duty Legal Officer',           'Legal Officer'),
    ('Prevention Division',                 'Director - Prevention',        'Director'),
    ('Prevention Division',                 'Prevention Programme Officer', 'Programme Officer'),
    ('Administration Division',             'Director - Administration',    'Director'),
    ('Administration Division',             'Administrative Officer',       'Administrative Officer'),
    ('Finance Division',                    'Chief Accountant',             'Chief Accountant'),
    ('Finance Division',                    'Accounts Officer',             'Accounts Officer'),
    ('IT Division',                         'Head of IT',                   'Head of IT'),
    ('IT Division',                         'IT Officer',                   'IT Officer')
) AS p (department_name, full_name, designation)
JOIN departments d ON d.department_name = p.department_name;

INSERT INTO custody_items (item_name) VALUES
    ('Mobile phone'),
    ('Laptop'),
    ('Tablet'),
    ('Camera'),
    ('Smart watch'),
    ('USB / storage device'),
    ('Bag');

-- The administrator account is NOT created here: the backend seeds it at start-up from
-- APP_ADMIN_USERNAME / APP_ADMIN_PASSWORD so that no password appears in SQL files.

-- =====================================================================================
-- Vehicle Management: gate log (V9 adds the VEHICLE_MANAGER role to the app_user check above;
-- V10 replaces the V9 fleet tables with these two).
-- =====================================================================================

-- ------------------------------------------------------------------ company vehicles (dropdown)
CREATE TABLE company_vehicle (
    id                   BIGSERIAL    PRIMARY KEY,
    -- As displayed, e.g. "WP CAB-1234".
    registration_number  VARCHAR(20)  NOT NULL,
    -- Letters and digits only, upper case ("WPCAB1234"): "WP CAB-1234" and "wp cab 1234" are the same vehicle.
    registration_key     VARCHAR(20)  NOT NULL CHECK (registration_key ~ '^[A-Z0-9]{2,20}$'),
    -- Optional label shown in the dropdown, e.g. "Toyota Hiace - Director General".
    description          VARCHAR(100),
    -- Inactive vehicles are hidden from the dropdown; their gate records are kept.
    active               BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at           TIMESTAMPTZ  NOT NULL,
    updated_at           TIMESTAMPTZ
);
CREATE UNIQUE INDEX ux_company_vehicle_registration ON company_vehicle (registration_key);

-- ------------------------------------------------------------------ gate entries
CREATE TABLE gate_entry (
    id                   BIGSERIAL    PRIMARY KEY,
    entry_reference      VARCHAR(20)  NOT NULL UNIQUE,                 -- e.g. VEH-20261216-0001
    -- Set for a company vehicle; NULL for any other vehicle.
    company_vehicle_id   BIGINT       REFERENCES company_vehicle (id) ON DELETE RESTRICT,
    -- Number plate as recorded at the gate (copied from the company vehicle, or typed).
    registration_number  VARCHAR(20)  NOT NULL,
    registration_key     VARCHAR(20)  NOT NULL CHECK (registration_key ~ '^[A-Z0-9]{2,20}$'),
    note                 VARCHAR(300),
    check_in_time        TIMESTAMPTZ  NOT NULL,
    checked_in_by        BIGINT       NOT NULL REFERENCES app_user (id),
    check_out_time       TIMESTAMPTZ,
    checked_out_by       BIGINT       REFERENCES app_user (id),
    status               VARCHAR(12)  NOT NULL CHECK (status IN ('INSIDE', 'CHECKED_OUT')),
    version              BIGINT       NOT NULL DEFAULT 0,
    -- Inside: no exit yet. Checked out: exit time (not before entry) and the officer are recorded.
    CONSTRAINT ck_gate_entry_exit CHECK (
        (status = 'INSIDE' AND check_out_time IS NULL AND checked_out_by IS NULL)
        OR
        (status = 'CHECKED_OUT' AND check_out_time IS NOT NULL AND check_out_time >= check_in_time
            AND checked_out_by IS NOT NULL)
    )
);
-- A vehicle cannot be checked in twice without leaving in between (safe under concurrency).
CREATE UNIQUE INDEX ux_gate_entry_one_inside ON gate_entry (registration_key) WHERE status = 'INSIDE';
CREATE INDEX ix_gate_entry_check_in_time ON gate_entry (check_in_time DESC);
CREATE INDEX ix_gate_entry_check_out_time ON gate_entry (check_out_time DESC);
CREATE INDEX ix_gate_entry_company_vehicle ON gate_entry (company_vehicle_id);

COMMENT ON TABLE company_vehicle IS 'Company vehicles offered in the gate check-in dropdown (maintained by administrators)';
COMMENT ON TABLE gate_entry IS 'Vehicles coming in (check-in) and going out (check-out) through the gate';
