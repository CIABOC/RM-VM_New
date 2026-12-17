-- Vehicle Management becomes a gate log: each vehicle that comes in through the gate is checked in,
-- and checked out when it leaves. Company vehicles are chosen from a list kept by administrators;
-- any other vehicle is recorded by its number plate. Replaces the fleet / trip tables of V9
-- (odometer, fuel, maintenance, ...), which are no longer used. The VEHICLE_MANAGER role stays.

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

-- Vehicles registered under V9, if any, become company vehicles.
INSERT INTO company_vehicle (registration_number, registration_key, description, active, created_at)
SELECT registration_number, registration_key, left(make || ' ' || model, 100), status <> 'INACTIVE', created_at
FROM vehicle;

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

-- ------------------------------------------------------------------ V9 fleet tables (no longer used)
DROP TABLE vehicle_usage;
DROP TABLE vehicle_image;
DROP TABLE vehicle;
