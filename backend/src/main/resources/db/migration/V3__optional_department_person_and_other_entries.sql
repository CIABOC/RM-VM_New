-- 1. "Other" purpose of visit: the receptionist types the purpose manually.
ALTER TABLE visit_category ADD COLUMN requires_details BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE visit_category SET requires_details = TRUE WHERE lower(category_name) = 'other';

-- 2. Department and person to meet become optional, and either may be typed manually ("Other").
--    A visit stores either the selected row or the typed text, never both.
ALTER TABLE visitor
    ADD COLUMN category_other       VARCHAR(150),
    ADD COLUMN department_other     VARCHAR(150),
    ADD COLUMN person_to_meet_other VARCHAR(150),
    ALTER COLUMN department_id     DROP NOT NULL,
    ALTER COLUMN person_to_meet_id DROP NOT NULL,
    ADD CONSTRAINT ck_visitor_department_choice CHECK (department_id IS NULL OR department_other IS NULL),
    ADD CONSTRAINT ck_visitor_person_choice     CHECK (person_to_meet_id IS NULL OR person_to_meet_other IS NULL);

-- 3. Official CIABOC division list. Existing rows are renamed or retired (never deleted) so past
--    visits keep their department.
UPDATE department SET department_name = 'Investigation (Corruption) Division' WHERE department_name = 'Investigation Division';
UPDATE department SET department_name = 'IT Division' WHERE department_name = 'Information Technology Division';
UPDATE department SET active = FALSE WHERE department_name = 'Office of the Director General';

INSERT INTO department (department_name) VALUES
    ('Court Affairs Division'),
    ('Internal Audit Division'),
    ('Policy, Planning & Training Division'),
    ('Assets and Liabilities Declaration Division'),
    ('Complaint Management Division')
ON CONFLICT DO NOTHING;

-- Placeholder officers follow their division.
UPDATE person_to_meet SET active = FALSE
WHERE department_id IN (SELECT id FROM department WHERE NOT active);

UPDATE person_to_meet
SET department_id = (SELECT id FROM department WHERE department_name = 'Complaint Management Division')
WHERE full_name = 'Complaints Officer';
