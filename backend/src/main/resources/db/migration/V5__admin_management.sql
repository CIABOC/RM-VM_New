-- Administration: reference data and user accounts are maintained from the admin screens.

-- 1. Quick-add items offered in the device custody section of the registration form.
--    They are suggestions only: custody records store the item name as text.
CREATE TABLE custody_item_preset (
    id         BIGSERIAL    PRIMARY KEY,
    item_name  VARCHAR(100) NOT NULL,
    active     BOOLEAN      NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX ux_custody_item_preset_name ON custody_item_preset (lower(item_name));

INSERT INTO custody_item_preset (item_name) VALUES
    ('Mobile phone'),
    ('Laptop'),
    ('Tablet'),
    ('Camera'),
    ('Smart watch'),
    ('USB / storage device'),
    ('Bag');

-- 2. Accounts. security_stamp changes whenever the username, role, enabled flag or password
--    changes; sessions opened with an older stamp are signed out on their next request.
ALTER TABLE app_user
    ADD COLUMN security_stamp BIGINT      NOT NULL DEFAULT 0,
    ADD COLUMN updated_at     TIMESTAMPTZ;
