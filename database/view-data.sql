-- =====================================================================================
-- CIABOC VMS - read-only queries to look at the data (psql or pgAdmin Query Tool).
-- Connect to the ciaboc_vms database. Table names are those of migration V6 and later.
-- =====================================================================================

-- ------------------------------------------------------------------ 1. Registration form options

-- Purposes of Visit ("Other"-style rows, typed manually, are listed last on the form)
SELECT id, category_name AS purpose, requires_details AS typed_manually, active
FROM purposes_of_visit
ORDER BY requires_details, id;

-- Departments
SELECT id, department_name AS department, active
FROM departments
ORDER BY department_name;

-- Persons to Meet, with their department
SELECT p.id, p.full_name AS person, p.designation, d.department_name AS department, p.active
FROM persons_to_meet p
JOIN departments d ON d.id = p.department_id
ORDER BY d.department_name, p.full_name;

-- Custody Items (quick-add suggestions)
SELECT id, item_name AS item, active
FROM custody_items
ORDER BY id;

-- ------------------------------------------------------------------ 2. Registered visitors

-- All visits, newest first. Purpose / department / person show the typed value when "Other" was used.
SELECT
    v.visitor_reference                                        AS reference,
    v.full_name                                                AS visitor,
    v.identification_number                                    AS nic_passport,
    v.phone_number                                             AS phone,
    COALESCE(v.category_other, c.category_name)                AS purpose,
    COALESCE(d.department_name, v.department_other)            AS department,
    COALESCE(p.full_name, v.person_to_meet_other)              AS person_to_meet,
    v.status,
    v.check_in_time  AT TIME ZONE 'Asia/Colombo'               AS check_in,
    v.check_out_time AT TIME ZONE 'Asia/Colombo'               AS check_out,
    reg.full_name                                              AS registered_by,
    (SELECT count(*) FROM device_custody dc WHERE dc.visitor_id = v.id)                                       AS custody_items,
    (SELECT count(*) FROM device_custody dc WHERE dc.visitor_id = v.id AND dc.custody_status = 'PENDING_RELEASE') AS items_not_returned
FROM visitor v
JOIN      purposes_of_visit c ON c.id = v.category_id
LEFT JOIN departments       d ON d.id = v.department_id
LEFT JOIN persons_to_meet   p ON p.id = v.person_to_meet_id
JOIN      app_user        reg ON reg.id = v.created_by
ORDER BY v.check_in_time DESC;

-- Visitors registered today (Sri Lanka time)
SELECT v.visitor_reference, v.full_name, v.status,
       v.check_in_time AT TIME ZONE 'Asia/Colombo' AS check_in
FROM visitor v
WHERE (v.check_in_time AT TIME ZONE 'Asia/Colombo')::date = (now() AT TIME ZONE 'Asia/Colombo')::date
ORDER BY v.check_in_time DESC;

-- Visitors currently inside
SELECT v.visitor_reference, v.full_name, v.phone_number,
       v.check_in_time AT TIME ZONE 'Asia/Colombo' AS check_in
FROM visitor v
WHERE v.status = 'INSIDE'
ORDER BY v.check_in_time;

-- ------------------------------------------------------------------ 3. Devices held in custody

SELECT dc.custody_reference, v.visitor_reference, v.full_name AS visitor,
       dc.item_name, dc.item_description, dc.quantity, dc.custody_status,
       dc.collection_time AT TIME ZONE 'Asia/Colombo' AS collected,
       dc.release_time    AT TIME ZONE 'Asia/Colombo' AS returned
FROM device_custody dc
JOIN visitor v ON v.id = dc.visitor_id
ORDER BY dc.collection_time DESC;

-- ------------------------------------------------------------------ 4. Staff accounts (password hashes not shown)

SELECT id, username, full_name, role, enabled,
       created_at AT TIME ZONE 'Asia/Colombo' AS created
FROM app_user
ORDER BY full_name;
