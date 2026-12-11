-- =====================================================================================
-- CIABOC VMS - search visitors directly in PostgreSQL (read-only queries)
-- Works in pgAdmin or psql. Times are shown in Sri Lanka time (Asia/Colombo).
-- =====================================================================================


-- -------------------------------------------------------------------------------------
-- 1. MAIN SEARCH - edit the values in "params", leave NULL to ignore a filter.
--    Matches the Visitors page: name or NIC/passport (partial match, any case, spaces
--    and dashes ignored), check-in date, status and department. People inside first.
-- -------------------------------------------------------------------------------------
WITH params AS (
    SELECT
        'perera'::text  AS search_text,   -- part of the name or NIC/passport; NULL = everyone
        NULL::date      AS visit_date,    -- e.g. DATE '2026-12-04';            NULL = any date
        NULL::text      AS status,        -- 'INSIDE' or 'CHECKED_OUT';         NULL = any
        NULL::text      AS department     -- part of the department name;       NULL = any
),
custody AS (
    SELECT visitor_id,
           count(*)                                               AS total_items,
           count(*) FILTER (WHERE custody_status = 'PENDING_RELEASE') AS pending_items
    FROM device_custody
    GROUP BY visitor_id
)
SELECT
    v.visitor_reference,
    v.full_name,
    v.identification_number,
    v.phone_number,
    COALESCE(v.category_other, c.category_name)                                    AS purpose,
    COALESCE(d.department_name, v.department_other)                                AS department,
    COALESCE(p.full_name, v.person_to_meet_other)                                  AS person_to_meet,
    to_char(v.check_in_time  AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH12:MI AM')  AS check_in,
    to_char(v.check_out_time AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH12:MI AM')  AS check_out,
    v.status,
    CASE
        WHEN cu.total_items IS NULL  THEN 'NOT_REQUIRED'
        WHEN cu.pending_items > 0    THEN 'PENDING_RELEASE'
        ELSE 'RELEASED'
    END                                                                            AS custody_status,
    COALESCE(cu.pending_items, 0)                                                  AS items_pending,
    reg.full_name                                                                  AS registered_by
FROM visitor v
CROSS JOIN params f
JOIN      purposes_of_visit c ON c.id  = v.category_id
LEFT JOIN departments     d ON d.id  = v.department_id
LEFT JOIN persons_to_meet p ON p.id  = v.person_to_meet_id
LEFT JOIN custody       cu ON cu.visitor_id = v.id
JOIN      app_user     reg ON reg.id = v.created_by
WHERE
    (f.search_text IS NULL OR f.search_text = ''
        OR lower(v.full_name) LIKE '%' || lower(trim(f.search_text)) || '%'
        OR v.identification_number LIKE '%' || upper(regexp_replace(f.search_text, '[[:space:]/-]', '', 'g')) || '%')
    AND (f.visit_date IS NULL
        OR (v.check_in_time AT TIME ZONE 'Asia/Colombo')::date = f.visit_date)
    AND (f.status IS NULL OR v.status = upper(f.status))
    AND (f.department IS NULL
        OR COALESCE(d.department_name, v.department_other) ILIKE '%' || f.department || '%')
ORDER BY (v.status = 'INSIDE') DESC, v.check_in_time DESC
LIMIT 200;


-- -------------------------------------------------------------------------------------
-- 2. Full visit history of one person by NIC / passport number (exact match)
-- -------------------------------------------------------------------------------------
SELECT v.visitor_reference, v.full_name, v.status,
       to_char(v.check_in_time  AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH12:MI AM') AS check_in,
       to_char(v.check_out_time AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH12:MI AM') AS check_out,
       COALESCE(d.department_name, v.department_other) AS department
FROM visitor v
LEFT JOIN departments d ON d.id = v.department_id
WHERE v.identification_number = upper(regexp_replace('2001 2345 6454', '[[:space:]/-]', '', 'g'))  -- <- NIC here
ORDER BY v.check_in_time DESC;


-- -------------------------------------------------------------------------------------
-- 3. Who is inside the premises right now
-- -------------------------------------------------------------------------------------
SELECT v.visitor_reference, v.full_name, v.identification_number, v.phone_number,
       COALESCE(d.department_name, v.department_other) AS department,
       to_char(v.check_in_time AT TIME ZONE 'Asia/Colombo', 'HH12:MI AM') AS checked_in_at,
       round(extract(epoch FROM now() - v.check_in_time) / 60)          AS minutes_inside
FROM visitor v
LEFT JOIN departments d ON d.id = v.department_id
WHERE v.status = 'INSIDE'
ORDER BY v.check_in_time;


-- -------------------------------------------------------------------------------------
-- 4. Items still held in custody (must be returned before those visitors can leave)
-- -------------------------------------------------------------------------------------
SELECT dc.custody_reference, dc.item_name, dc.item_description, dc.quantity,
       v.visitor_reference, v.full_name, v.phone_number,
       to_char(dc.collection_time AT TIME ZONE 'Asia/Colombo', 'YYYY-MM-DD HH12:MI AM') AS collected_at,
       u.full_name AS collected_by
FROM device_custody dc
JOIN visitor  v ON v.id = dc.visitor_id
JOIN app_user u ON u.id = dc.collected_by
WHERE dc.custody_status = 'PENDING_RELEASE'
ORDER BY dc.collection_time;


-- -------------------------------------------------------------------------------------
-- 5. Visitor count per day and department for a date range (simple report)
-- -------------------------------------------------------------------------------------
SELECT (v.check_in_time AT TIME ZONE 'Asia/Colombo')::date      AS visit_date,
       COALESCE(d.department_name, v.department_other, '(not specified)') AS department,
       count(*)                                                AS visitors
FROM visitor v
LEFT JOIN departments d ON d.id = v.department_id
WHERE (v.check_in_time AT TIME ZONE 'Asia/Colombo')::date BETWEEN DATE '2026-12-01' AND DATE '2026-12-31'
GROUP BY 1, 2
ORDER BY 1 DESC, 3 DESC;
