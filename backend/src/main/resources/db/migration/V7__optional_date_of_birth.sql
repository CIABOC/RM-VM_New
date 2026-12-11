-- Date of birth is no longer entered by the receptionist. For a NIC the backend decodes it from
-- the number; a passport number carries no date of birth, so the column now accepts NULL.
-- The column and all existing values are kept.
ALTER TABLE visitor ALTER COLUMN date_of_birth DROP NOT NULL;
