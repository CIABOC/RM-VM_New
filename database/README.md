# Database

PostgreSQL 15+ (developed on 18). The schema is owned by **Flyway**: migrations live in
`backend/src/main/resources/db/migration` and run automatically when the backend starts.
Hibernate only validates the schema (`ddl-auto: validate`).

## First-time setup

```bash
psql -U postgres -h localhost -v vms_password='<DB_PASSWORD from backend/.env>' -f database/create-database.sql
```

This creates the `ciaboc_vms` login role and the `ciaboc_vms` database it owns. Start the backend
and Flyway creates the tables, indexes and initial reference data.

## Tables

| Table | Purpose |
|---|---|
| `app_user` | Reception staff accounts (BCrypt hashes, roles `ADMIN` / `RECEPTIONIST`) |
| `purposes_of_visit`, `departments`, `persons_to_meet`, `custody_items` | Registration form options, named after the Administration tabs (`active = false` hides a row). Renamed from `visit_category`, `department`, `person_to_meet`, `custody_item_preset` in V6 |
| `visitor` | One row per visit. Status `INSIDE` / `CHECKED_OUT`; history is never deleted. Department and person to meet are optional and may be typed manually (`department_other`, `person_to_meet_other`); the "Other" purpose is stored in `category_other` |
| `device_custody` | Items held for a visitor. Status `PENDING_RELEASE` / `RELEASED` |
| `visitor_id_card_image` | Optional identity card photos (front / back, at most one each per visit), stored as `bytea` |
| `reference_counter` | Daily counters behind `VIS-yyyymmdd-nnnn` and `CUS-yyyymmdd-nnnn` |
| `audit_log` | Append-only audit trail |

Integrity rules enforced in the database itself:

- `ux_visitor_one_active_visit`: at most one `INSIDE` visit per identification number, even under concurrent registrations.
- `ck_visitor_checkout` / `ck_custody_release`: status and timestamps must agree (for example, a released item always has a release time and a releasing user).
- Foreign keys with `ON DELETE RESTRICT` between visitors and their custody records.

## Maintaining reference data and accounts

Use the **Administration** area of the application (sign in with an `ADMIN` account):

- **Purposes of Visit, Departments, Persons to Meet, Custody Items** feed the registration form. Deactivating a row
  hides it from the form but keeps it on past visits. Rows used by past visits cannot be deleted.
- **User Accounts**: create reception staff and administrators, edit them, disable them, or reset passwords.
  Accounts are never deleted, because visits and custody records reference them.

The officers seeded in `V2__reference_data.sql` are **role placeholders** ("Director - Legal",
"Duty Investigating Officer", ...). Replace them with the real officers before go-live.

| Table | Maintained from |
|---|---|
| `purposes_of_visit` · `departments` · `persons_to_meet` | Administration → Purposes of Visit · Departments · Persons to Meet |
| `custody_items` | Administration → Custody Items (quick-add suggestions only; custody rows store the name as text) |
| `app_user` | Administration → User Accounts (`security_stamp` signs out sessions after security-relevant changes) |
