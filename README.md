# CIABOC Visitor Management System (VMS) and Vehicle Management System

Two systems for the **Commission to Investigate Allegations of Bribery or Corruption**, in one application with one
set of accounts:

- **Visitor Management**: reception staff register visitors, record check-in and check-out, hold visitors' devices
  in custody, and keep visit records.
- **Vehicle Management**: a gate log. Vehicle managers check vehicles in when they come in through the gate and out
  when they leave; administrators view the records and keep the company vehicle dropdown.
  See [Vehicle Management System](#vehicle-management-system-gate-log).

Both systems share **one sign-in page, `/login`**, for every account. After signing in, administrators and
reception staff open Visitor Management and gate officers (vehicle managers) open Vehicle Management.

| | |
|---|---|
| `backend/` | Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA / Hibernate, Bean Validation, Flyway |
| `frontend/` | React 19, TypeScript, Tailwind CSS 4, React Router 7, Axios, Lucide icons (Vite) |
| `database/` | PostgreSQL setup script and notes on maintaining reference data |

The frontend and backend are separate applications. The browser only talks to the REST API, never to PostgreSQL.

## Running locally

Prerequisites: JDK 21, Maven 3.9+, Node 20+, PostgreSQL 15+.

```bash
# 1. Configuration: copy the template and set DB_PASSWORD (and the admin password if you like)
cp backend/.env.example backend/.env

# 2. Database (once, as a PostgreSQL superuser)
psql -U postgres -h localhost -v vms_password='<DB_PASSWORD>' -f database/create-database.sql

# 3. Backend on http://localhost:8090 (Flyway creates the schema and seeds the admin on first start)
cd backend && mvn spring-boot:run

# 4. Frontend on http://localhost:5173 (proxies /api to the backend)
cd frontend && npm install && npm run dev
```

Development sign-in: **Admin / Admin1954**. It comes from `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD` in
`backend/.env`, and the backend logs a warning while the development password is in use.

> **Windows note:** this folder name contains `&`, which breaks npm's `.cmd` shims. The npm scripts therefore call
> `node node_modules/...` directly, so always use `npm run dev` / `npm run build`, not `npx vite`.

Tests:

- `cd backend && mvn test`: business-rule unit tests, the role/CSRF security tests (`ModuleAuthorizationTest`) and
  `VehicleGateIntegrationTest`. The integration test runs against a throwaway PostgreSQL 18 container
  (Testcontainers), so it needs **Docker Desktop running**; without Docker it is reported as skipped. It covers the
  migrations, the full check-in / check-out flow, concurrent check-ins of one plate, the database constraints and
  the audit rows.
- `cd frontend && npm test` (Vitest + Testing Library: sign-in routes, menus per role, unauthorised access, form
  validation, gate check-in / check-out) and `npm run build` (type-check + production build).

## Running with Docker (access from other devices)

Database, backend and web run in three containers on one server PC; other devices use a browser at
`https://<server-PC-IP>:8443`. Copy `.env.example` to `.env`, set the IP and passwords, then
`docker compose up -d --build`. Full steps (firewall, HTTPS certificate, updates, backups): [DOCKER.md](DOCKER.md).

## Business rules and where they are enforced

| Rule | Enforcement |
|---|---|
| Unique visitor reference (`VIS-20261204-0001`) | Atomic daily counter (`INSERT … ON CONFLICT … RETURNING`) + unique constraint |
| Check-in / check-out / release times come from the server | `TimeService`. The API has no timestamp inputs |
| One active visit per NIC / passport | Service check + partial unique index `ux_visitor_one_active_visit` (safe under concurrency) |
| A visitor cannot check out twice | `VisitorService.checkout` → `409 ALREADY_CHECKED_OUT` |
| **No checkout while any custody item is `PENDING_RELEASE`** | `VisitorService.checkout` inside a transaction holding a `SELECT … FOR UPDATE` lock on the visitor row → `409 CUSTODY_PENDING_RELEASE` with the pending items |
| Release records time and responsible receptionist | `CustodyService.release` + DB check constraint |
| History is retained | Only an administrator can delete a visit (`DELETE /api/admin/visitors/{id}` with a required `reason`), never while devices are still held. Custody records and ID card images go with it; the audit log keeps a summary (masked NIC), who deleted it and why. FKs are `ON DELETE RESTRICT` |
| Audit trail | `audit_log` table + `AUDIT` log category: sign-in/out (and failures, including `LOGIN_DENIED_MODULE`), registration, detail views, lookups, custody collect/release, checkout, blocked checkout, and every vehicle action (below) |

## REST API

All endpoints except `POST /api/auth/login` and `GET /api/auth/csrf` require an authenticated session.
State-changing requests need the `X-XSRF-TOKEN` header (Axios sends it automatically from the `XSRF-TOKEN` cookie).
Errors share one shape: `{ status, code, message, fieldErrors?, details? }`.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/auth/csrf` | Issues the CSRF cookie |
| POST | `/api/auth/login` | `{username, password}` → user. Locks for 15 min after 5 failures |
| POST | `/api/auth/logout` | Invalidates the session |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/password` | `{currentPassword, newPassword}`: any user changes their own password (**My Account** page). Wrong current passwords count towards the sign-in lock. Other sessions are signed out |
| GET | `/api/dashboard/statistics` | Checked in today (`checkedInToday`), currently inside, checked out today, items in custody |
| POST | `/api/visitors` | Register (optional `custodyItems[]`) → `201` with the full record |
| GET | `/api/visitors` | `q, date, status, departmentId, page, size`. Most recent check-in first. ID numbers masked |
| GET | `/api/visitors/search` | Same as the list, `q` required |
| GET | `/api/visitors/lookup?identificationNumber=` | Returning-visitor prefill + active-visit check |
| GET | `/api/visitors/{id}` | Full unmasked record (audited) |
| GET | `/api/visitors/{id}/id-card/{front\|back}` | Identity card image (audited, `Cache-Control: no-store`) |
| POST | `/api/visitors/{id}/checkout` | Enforces the custody rule |
| POST | `/api/custody` | `{visitorId, itemName, itemDescription, quantity}` for a visitor already inside |
| GET | `/api/custody/visitor/{visitorId}` | Custody items of a visitor |
| POST | `/api/custody/{id}/release` | Mark an item returned |
| GET | `/api/departments`, `/api/categories`, `/api/persons-to-meet[?departmentId=]`, `/api/custody-items` | Active reference data |

### Administration (`ADMIN` role only)

Administrators sign in on the same page and land in **Administration** (`/admin`). Everything there is audited.
Their menu is **Dashboard, Visitors, Administration, Vehicle Management**: they can view visitor records but not register visitors,
check them out or change custody items (`POST /api/visitors/**`, `POST /api/custody/**` and the returning-visitor
lookup are `RECEPTIONIST` only).

| Method | Path | Notes |
|---|---|---|
| GET / POST | `/api/admin/users` | List / create accounts (password ≥ 8 chars with a letter and a digit) |
| PUT | `/api/admin/users/{id}` | Edit username, name, role, enabled. You cannot disable or demote yourself, nor the last active admin |
| POST | `/api/admin/users/{id}/password` | Reset a password (also lifts a sign-in lock) |
| GET / POST | `/api/admin/{categories\|departments\|persons-to-meet\|custody-items}` | Lists include inactive rows |
| PUT / DELETE | `/api/admin/{…}/{id}` | Deactivate to hide from the form. Delete is refused (`409 IN_USE`) for rows used by past visits |

Disabling an account, or changing its username, role or password, signs out its open sessions on their next request
(`app_user.security_stamp`, checked by `SessionValidationFilter`).

## Vehicle Management System (gate log)

Records the vehicles that **come in through the gate** (check in) and **go out through the gate** (check out).
Company vehicles are picked from a dropdown that administrators maintain; any other vehicle is recorded by typing
its number plate. Each record keeps the vehicle, an optional note, the check-in and check-out times and the officer
for each, all set by the server.

Same accounts, session cookie, CSRF protection, BCrypt passwords and sign-in lock as Visitor Management: there is
no second login database. Everyone signs in at `/login` (`POST /api/auth/login` with `{username, password}`):
administrators and receptionists then open the visitor dashboard, vehicle managers the vehicle dashboard. (The
API still accepts an optional `module` and then refuses accounts that cannot use that system with
`403 MODULE_NOT_PERMITTED`, audited as `LOGIN_DENIED_MODULE`; the web app no longer sends it.)

### Roles

| Role | Visitor Management | Vehicle Management |
|---|---|---|
| `ADMIN` | Yes | Menu **Dashboard, History, Administration** (like Visitor Management: views the gate records but does not check vehicles in or out; the check-in / check-out pages send administrators back to the dashboard). **Administration** with two tabs (like Visitor Management's): **Company Vehicles** (add, edit, hide or delete entries in the check-in dropdown) and **Vehicle Users** (vehicle manager accounts) |
| `RECEPTIONIST` | Yes | No (`403`) |
| `VEHICLE_MANAGER` | No (`403`) | Dashboard, check in, check out, history, My Account. Cannot change the company vehicle list |

The rules are enforced in `SecurityConfig` (URL rules) and `AuthController` (sign-in); the gate API itself still accepts check-in / check-out from `ADMIN` as well as `VEHICLE_MANAGER`. The frontend only hides what a
role cannot use (`frontend/src/lib/access.ts`). Existing `ADMIN` and `RECEPTIONIST` accounts are unchanged.

Pages: `/vehicles/dashboard`, `/vehicles/check-in`, `/vehicles/check-out`, `/vehicles/history`,
`/vehicles/admin/company-vehicles` and `/vehicles/admin/users` (administrators), `/vehicles/account`. A signed-out user opening
any `/vehicles/*` page is sent to `/login`.

### Rules

| Rule | Enforcement |
|---|---|
| Number plates (`WP CAB-1234` = `wp cab 1234`) | Stored upper case with single spaces; compared by a letters-and-digits key (`RegistrationNumbers`). Letters, digits, spaces and hyphens only |
| A vehicle cannot be inside twice | Service check + partial unique index `ux_gate_entry_one_inside` → `409 VEHICLE_ALREADY_INSIDE`. Two officers checking in the same plate at once: exactly one succeeds |
| A typed plate that is on the company list | Linked to that company vehicle, so it counts as a company vehicle |
| Only vehicles inside can be checked out | `SELECT … FOR UPDATE` on the entry → `409 VEHICLE_ALREADY_CHECKED_OUT`. The database checks that exit time and officer are set exactly when the status is `CHECKED_OUT` (`ck_gate_entry_exit`) |
| Times and officers come from the server | The API has no timestamp inputs and no endpoint edits or deletes a gate record |
| Company vehicle list | Administrators only. Unique plate (`ux_company_vehicle_registration`). Hidden entries leave the dropdown but stay on past records; an entry with gate records cannot be deleted (`409 IN_USE`) |
| Audit | `VEHICLE_CHECKED_IN`, `VEHICLE_CHECKED_OUT`, `VEHICLE_GATE_BLOCKED` (refused check-in / check-out, recorded even though the request fails), and `REFERENCE_DATA_CREATED / UPDATED / DELETED` with entity `COMPANY_VEHICLE` |

Gate references look like `VEH-20261216-0001` (same daily counter as visitor references).

### API

| Method | Path | Roles | Notes |
|---|---|---|---|
| GET | `/api/vehicles/company-vehicles` | ADMIN, VEHICLE_MANAGER | Active company vehicles (the check-in dropdown) |
| GET | `/api/vehicles/gate/dashboard` | ADMIN, VEHICLE_MANAGER | Inside now (company / other), checked in and out today, vehicles inside, recent check-ins and check-outs |
| GET | `/api/vehicles/gate/inside` | ADMIN, VEHICLE_MANAGER | Vehicles inside, latest first |
| GET | `/api/vehicles/gate/entries` | ADMIN, VEHICLE_MANAGER | `q` (plate, reference, note), `from`, `to` (check-in date), `status` (`INSIDE`/`CHECKED_OUT`), `type` (`COMPANY`/`OTHER`), `page`, `size` (≤ 100). Latest check-in first |
| GET | `/api/vehicles/gate/entries/{id}` | ADMIN, VEHICLE_MANAGER | One record |
| POST | `/api/vehicles/gate/check-in` | ADMIN, VEHICLE_MANAGER | `{companyVehicleId}` or `{registrationNumber}`, optional `note` (≤ 300) → `201` record |
| POST | `/api/vehicles/gate/entries/{id}/check-out` | ADMIN, VEHICLE_MANAGER | Records the exit |
| GET / POST | `/api/admin/company-vehicles` | ADMIN | List (including hidden) / add `{registrationNumber, description, active}` |
| PUT / DELETE | `/api/admin/company-vehicles/{id}` | ADMIN | Edit / delete (refused once the vehicle has gate records) |

Vehicle manager accounts are created under **Administration → Vehicle Users** (or Administration → User Accounts) with the role
*Vehicle Manager*. Schema: `V9__vehicle_management.sql` (adds the `VEHICLE_MANAGER` role) and
`V10__vehicle_gate_log.sql` (tables `company_vehicle` and `gate_entry`; it replaces the V9 fleet tables, copying any
V9 vehicles into the company vehicle list). Both run automatically on the next backend start.

## Security

- Session cookie `CIABOC_VMS_SESSION` (HttpOnly, SameSite=Lax, `Secure` via `SESSION_COOKIE_SECURE`). Idle timeout `SESSION_TIMEOUT` (default 30 min). The session id is rotated at sign-in.
- CSRF protection on every state-changing request. CORS limited to `APP_CORS_ORIGINS`.
- BCrypt (cost 12). No credentials in the frontend. The admin account is seeded from environment variables.
- NIC / passport numbers are masked in lists. The full value is returned only by the audited details endpoint.
- Identity card images (optional, front/back) are sent with the registration as base64 JPEG/PNG/WebP. The backend verifies the real file signature and enforces a 3 MB cap. They are stored in `visitor_id_card_image`, never listed, hidden in the details panel until revealed, and every view is audited (`ID_CARD_VIEWED`).
- The camera only works in a secure context: `http://localhost` during development, **HTTPS** in production. Without it, staff can still upload images.
- Every secret comes from environment variables or `backend/.env` (git-ignored).

## Before production

1. Set strong `APP_ADMIN_PASSWORD` and `DB_PASSWORD` values. To rotate an existing admin password, set `APP_ADMIN_RESET_PASSWORD=true` for one start.
2. Serve the frontend `dist/` and proxy `/api` to the backend from **one origin** over HTTPS, and set `SESSION_COOKIE_SECURE=true`.
3. Replace the placeholder officers in **Administration → Persons to Meet**, and create the reception accounts in **Administration → User Accounts** and the vehicle manager accounts in **Vehicle Management → Administration → Vehicle Users**.
4. Flyway logs a "PostgreSQL 18 not yet tested" notice. It is harmless; upgrading Spring Boot / Flyway later removes it.
