-- Reception hands the visitor a numbered token for each item taken into custody.
-- The receptionist types the token number in; it is optional and existing rows stay NULL.
ALTER TABLE device_custody ADD COLUMN token_number VARCHAR(20);
