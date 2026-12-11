-- Initial reference data for the registration dropdowns.
-- The officers below are ROLE PLACEHOLDERS. Replace them with the actual officers before go-live
-- (see database/README.md). Rows are never deleted - set active = false to retire one.

INSERT INTO visit_category (category_name) VALUES
    ('Complaint Submission'),
    ('Statement / Inquiry'),
    ('Official Meeting'),
    ('Document Submission / Collection'),
    ('Legal Matter'),
    ('Interview / Recruitment'),
    ('Supplier / Service Provider'),
    ('Other');

INSERT INTO department (department_name) VALUES
    ('Office of the Director General'),
    ('Investigation Division'),
    ('Legal Division'),
    ('Prevention Division'),
    ('Administration Division'),
    ('Finance Division'),
    ('Information Technology Division');

INSERT INTO person_to_meet (full_name, department_id, designation)
SELECT p.full_name, d.id, p.designation
FROM (VALUES
    ('Office of the Director General',  'Director General',                   'Director General'),
    ('Office of the Director General',  'Secretary to the Director General',  'Secretary'),
    ('Investigation Division',          'Director - Investigation',           'Director'),
    ('Investigation Division',          'Duty Investigating Officer',         'Investigating Officer'),
    ('Investigation Division',          'Complaints Officer',                 'Complaints Officer'),
    ('Legal Division',                  'Director - Legal',                   'Director'),
    ('Legal Division',                  'Duty Legal Officer',                 'Legal Officer'),
    ('Prevention Division',             'Director - Prevention',              'Director'),
    ('Prevention Division',             'Prevention Programme Officer',       'Programme Officer'),
    ('Administration Division',         'Director - Administration',          'Director'),
    ('Administration Division',         'Administrative Officer',             'Administrative Officer'),
    ('Finance Division',                'Chief Accountant',                   'Chief Accountant'),
    ('Finance Division',                'Accounts Officer',                   'Accounts Officer'),
    ('Information Technology Division', 'Head of IT',                         'Head of IT'),
    ('Information Technology Division', 'IT Officer',                         'IT Officer')
) AS p (department_name, full_name, designation)
JOIN department d ON d.department_name = p.department_name;
