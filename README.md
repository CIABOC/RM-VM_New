# CIABOC Visitor Management System (VMS)

Reception system for the **Commission to Investigate Allegations of Bribery or Corruption**. Staff use it to
register visitors, record check-in and check-out, hold visitors' devices in custody, and keep visit records.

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

Tests: `cd backend && mvn test` (business-rule unit tests) · `cd frontend && npm run build` (type-check + production build).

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
| Audit trail | `audit_log` table + `AUDIT` log category: sign-in/out (and failures), registration, detail views, lookups, custody collect/release, checkout, blocked checkout |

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
Their menu is **Dashboard, Visitors, Administration**: they can view visitor records but not register visitors,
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
3. Replace the placeholder officers in **Administration → Persons to Meet**, and create the reception accounts in **Administration → User Accounts**.
4. Flyway logs a "PostgreSQL 18 not yet tested" notice. It is harmless; upgrading Spring Boot / Flyway later removes it.
