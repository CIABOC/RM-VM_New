-- The reference tables take the names used in the Administration area:
--   Purposes of Visit -> purposes_of_visit     Departments    -> departments
--   Persons to Meet   -> persons_to_meet       Custody Items  -> custody_items
--
-- Tables are renamed, not copied: every row, id and foreign key stays as it is, so past visits keep
-- pointing at the same entries. Sequences, primary keys, indexes and the foreign key are renamed to
-- match. The visitor columns (category_id, department_id, person_to_meet_id) keep their names.

-- ------------------------------------------------------------------ Purposes of Visit
ALTER TABLE visit_category RENAME TO purposes_of_visit;
ALTER SEQUENCE visit_category_id_seq RENAME TO purposes_of_visit_id_seq;
ALTER INDEX visit_category_pkey RENAME TO purposes_of_visit_pkey;
ALTER INDEX ux_visit_category_name RENAME TO ux_purposes_of_visit_name;

-- ------------------------------------------------------------------ Departments
ALTER TABLE department RENAME TO departments;
ALTER SEQUENCE department_id_seq RENAME TO departments_id_seq;
ALTER INDEX department_pkey RENAME TO departments_pkey;
ALTER INDEX ux_department_name RENAME TO ux_departments_name;

-- ------------------------------------------------------------------ Persons to Meet
ALTER TABLE person_to_meet RENAME TO persons_to_meet;
ALTER SEQUENCE person_to_meet_id_seq RENAME TO persons_to_meet_id_seq;
ALTER INDEX person_to_meet_pkey RENAME TO persons_to_meet_pkey;
ALTER INDEX ix_person_to_meet_department RENAME TO ix_persons_to_meet_department;
ALTER TABLE persons_to_meet RENAME CONSTRAINT person_to_meet_department_id_fkey TO persons_to_meet_department_id_fkey;

-- ------------------------------------------------------------------ Custody Items
ALTER TABLE custody_item_preset RENAME TO custody_items;
ALTER SEQUENCE custody_item_preset_id_seq RENAME TO custody_items_id_seq;
ALTER INDEX custody_item_preset_pkey RENAME TO custody_items_pkey;
ALTER INDEX ux_custody_item_preset_name RENAME TO ux_custody_items_name;

COMMENT ON TABLE purposes_of_visit IS 'Purposes of Visit: options of the registration form''s Purpose of Visit dropdown (Administration > Purposes of Visit)';
COMMENT ON TABLE departments       IS 'Departments: Department to Visit dropdown and visitor list filter (Administration > Departments)';
COMMENT ON TABLE persons_to_meet   IS 'Persons to Meet: officers offered for the selected department (Administration > Persons to Meet)';
COMMENT ON TABLE custody_items     IS 'Custody Items: quick-add suggestions in the Device Custody section (Administration > Custody Items)';
