# University Campus Health and Medical Clearance System

A REST API that moves student medical requirements from paper to a digital workflow.
Students submit a clearance application and upload their medical laboratory results and
health forms; clinic staff review them, approve or return them, and issue a **digital medical
clearance** (PDF certificate). The student is notified by email when the clearance is issued,
and administrators can check whether a student is cleared for enrollment.

ITEC 116 — IT Elective 4 (Systems Integration and Architecture 2), Final Project.

---

## Features by role

| Role | What they can do |
|---|---|
| **Student** | Register and log in · view own account and student profile · submit one clearance application per term · upload / delete PDF, JPEG or PNG documents while the application is *Pending* or *NeedsRevision* · follow the review status and remarks · list own clearances and download the PDF certificate |
| **ClinicStaff** | Review the application queue (filter by status, paginate) · view and download documents · set *UnderReview*, *NeedsRevision*, *Approved* or *Rejected* with remarks · issue the clearance (PDF + email) · manage document types · list students |
| **Administrator** | List and create user accounts with any role · list, create, edit and delete student profiles · list, view and download clearances |

Every record a student reads is checked for ownership — a student can never see another
student's data.

---

## Tech stack

| Layer | Technology |
|---|---|
| API framework | NestJS (TypeScript, ESM) |
| ORM / database | TypeORM · MySQL protocol on **XAMPP MariaDB**, managed with phpMyAdmin |
| Authentication | JWT (`@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`), bcrypt password hashing |
| Validation | `class-validator`, `class-transformer` |
| Security | `helmet`, `@nestjs/throttler` (rate limiting), CORS allow-list |
| Files | Multer (memory storage) → local folder `backend/storage/uploads` |
| PDF certificates | PDFKit |
| Email | Nodemailer (Gmail SMTP) |
| API testing | Postman (collection in `postman/`) |
| Version control | Git & GitHub |
| Front-end (optional) | React + Vite (`frontend/`, bonus) |

Code quality tools come from the Nest CLI scaffold: Prettier, oxlint (`npm run lint`) and
Vitest (`npm test`).

---

## Architecture

```
Client (Postman / React SPA)
   │  HTTP + JSON, Authorization: Bearer <JWT>
   ▼
NestJS API  (global prefix /api/v1)
   Guards       rate limit → JWT authentication → role check (RBAC)
   Controller   receives the request, validates DTOs and path params
   Service      business rules, ownership checks, status rules
   Repository   TypeORM repositories / QueryBuilder (parameterized only)
   ▼
MySQL / MariaDB (XAMPP) — database: medical_clearance_db

Side services: local file storage (uploads + certificates) · PDFKit · Gmail SMTP
```

Every error, including 404 for unknown routes and 500, uses one format:

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Student not found.",
  "errors": ["No student exists with ID 999."],
  "timestamp": "2026-10-24T08:00:00.000Z"
}
```

---

## Prerequisites

- **Node.js** LTS (with npm)
- **XAMPP** (MariaDB/MySQL + phpMyAdmin)
- **Postman** (desktop app)
- Git

---

## Setup

### 1. MariaDB setting (Windows only, once)

Windows MariaDB stores table names in lower case by default, which breaks the PascalCase
table names (`Users`, `MedicalClearances`, …). In XAMPP Control Panel → MySQL → **Config** →
`my.ini`, add this line under `[mysqld]`, then **Stop** and **Start** MySQL:

```ini
lower_case_table_names=2
```

### 2. Create the database and the application user

In phpMyAdmin → **SQL** (logged in as root), choose your own strong password:

```sql
CREATE DATABASE medical_clearance_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'mcs_app'@'localhost' IDENTIFIED BY '<choose-a-strong-password>';
GRANT ALL PRIVILEGES ON medical_clearance_db.* TO 'mcs_app'@'localhost';
FLUSH PRIVILEGES;
```

The API connects with this dedicated user, which has privileges only on
`medical_clearance_db` — never with `root`.

### 3. Configure the environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

- `DB_PASSWORD` — the password from step 2.
- `JWT_SECRET` — a random string of at least 32 characters, e.g.
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- `SEED_ADMIN_*`, `SEED_STAFF_*`, `SEED_STUDENT_*` — emails and strong passwords for the
  demo accounts (8–72 characters with upper case, lower case, digit and special character).
- Email (optional): set `MAIL_ENABLED=true` and fill `SMTP_USER`, `SMTP_PASS`
  (a Gmail **App Password**) and `MAIL_FROM`. With `MAIL_ENABLED=false` the API only logs
  "Email skipped (MAIL_ENABLED=false)".

The API refuses to start if a required variable is missing or `JWT_SECRET` is too short.
`backend/.env` is git-ignored; only `.env.example` (placeholders) is committed.

### 4. Install, start and seed

```bash
npm install
npm run start:dev     # creates the tables on first start (DB_SYNCHRONIZE=true)
# in a second terminal, once "API running on http://localhost:3000/api/v1" appears:
npm run seed
```

`npm run seed` is idempotent (safe to run twice). It adds the database CHECK constraints and
creates one Administrator, one ClinicStaff, one Student with a student profile
(`2026-00001`, BSIT, year 4) and the document types *Laboratory Result*, *Health Form* and
*Chest X-Ray Result*. It refuses to run if a seed password is missing or weak.

Other scripts: `npm run build`, `npm run lint`, `npm test` (unit tests).

### 5. Front-end (optional)

With the API running, in a second terminal:

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Vite forwards `/api` to `http://localhost:3000`, so the browser only talks to one origin.
Log in with the seeded accounts; each role sees only its own pages. `npm run build` and
`npm run lint` check the front-end.

---

## Postman collection

1. Postman → **Import** → `postman/Medical-Clearance-System.postman_collection.json`.
2. Open the collection → **Variables** and fill `adminEmail`, `adminPassword`,
   `staffEmail`, `staffPassword`, `studentEmail`, `studentPassword` with the `SEED_*`
   values from your `backend/.env`. (They are not stored in the file — keep them out of Git.)
3. In folder **5 Medical Documents**, open both upload requests → **Body** → choose a small
   PDF for the `file` field.
4. Run the folders **in order** (0 → 7) with the **Collection Runner**. Login requests save
   the tokens and create requests save the new ids, so later requests reuse them.

Folders: 0 Auth · 1 Users · 2 Students · 3 Document Types · 4 Applications ·
5 Medical Documents · 6 Medical Clearances · 7 Security Tests.
Every request has tests for the status code and the response format.

> Login and register are limited to **5 requests per minute per IP**. A full run sends more
> than 5 logins within a minute, so the last login tests accept `401` or `429`.

---

## Endpoints (27)

Base URL: `http://localhost:3000/api/v1`. Every route needs `Authorization: Bearer <token>`
except login and register.

| # | Method | Path | Access | Success |
|---|---|---|---|---|
| A1 | POST | `/auth/login` | Public | 200 |
| A2 | POST | `/auth/register` | Public | 201 |
| A3 | GET | `/auth/me` | Authenticated | 200 |
| U1 | GET | `/users` | Administrator | 200 |
| U2 | POST | `/users` | Administrator | 201 |
| 1 | GET | `/users/{userId}` | Account owner, Administrator | 200 |
| 2 | GET | `/students` | ClinicStaff, Administrator | 200 |
| 3 | GET | `/students/{studentId}` | Owner, ClinicStaff, Administrator | 200 |
| 4 | POST | `/students` | Administrator | 201 |
| 5 | PATCH | `/students/{studentId}` | Administrator | 200 |
| 6 | DELETE | `/students/{studentId}` | Administrator | 204 |
| 7 | GET | `/document-types` | Authenticated | 200 |
| 8 | POST | `/document-types` | ClinicStaff | 201 |
| 9 | PUT | `/document-types/{documentTypeId}` | ClinicStaff | 200 |
| 10 | DELETE | `/document-types/{documentTypeId}` | ClinicStaff | 204 |
| 11 | GET | `/applications` | Student (own), ClinicStaff | 200 |
| 12 | POST | `/applications` | Student | 201 |
| 13 | GET | `/applications/{applicationId}` | Owner, ClinicStaff | 200 |
| 14 | PATCH | `/applications/{applicationId}` | ClinicStaff | 200 |
| 15 | GET | `/medical-documents?applicationId=` | Owner, ClinicStaff | 200 |
| 16 | POST | `/medical-documents` | Student (owner) | 201 |
| 17 | GET | `/medical-documents/{documentId}` | Owner, ClinicStaff | 200 |
| 18 | DELETE | `/medical-documents/{documentId}` | Student (owner) | 204 |
| C1 | GET | `/medical-clearances` | Student (own), ClinicStaff, Administrator | 200 |
| 19 | POST | `/medical-clearances` | ClinicStaff | 201 |
| 20 | GET | `/medical-clearances/{clearanceId}` | Owner, ClinicStaff, Administrator | 200 |
| 21 | GET | `/medical-clearances/{clearanceId}/certificate` | Owner, ClinicStaff, Administrator | 200 |

Lists return `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`
(`page` default 1, `limit` default 10, max 100).

---

## Security measures

- **Passwords** — bcrypt (cost 12); never returned or logged (`select: false` + explicit
  response mapping).
- **JWT** — HS256 only, secret from env (≥ 32 chars, checked at startup), expiry, issuer and
  audience verified; the user is re-loaded from the database on every request and the
  database role is used for authorization.
- **Deny by default** — global JWT and role guards; only login and register are public.
- **RBAC + ownership** — `@Roles()` on every route and ownership checks in the services
  (prevents IDOR, including through `?studentId=` and `?applicationId=`).
- **Input validation** — whitelist DTOs; unknown fields are rejected (blocks mass
  assignment such as `"role": "Administrator"`); ids are positive integers within the INT
  range.
- **SQL injection** — TypeORM repositories / QueryBuilder with named parameters only; sort
  and filter fields are whitelisted.
- **Brute force** — 100 requests/min per IP globally; 5/min on login and register (429).
- **Login hardening** — same message for unknown email and wrong password; a dummy bcrypt
  comparison keeps the timing similar.
- **File uploads** — max 5 MB, 1 file, PDF/JPEG/PNG only; extension, MIME type **and**
  magic bytes must match; names with paths are rejected; files are stored outside `src`
  with random UUID names and are never served statically.
- **Downloads** — path-traversal guard, `Content-Disposition: attachment`,
  `X-Content-Type-Options: nosniff`.
- **HTTP hardening** — helmet headers, no `X-Powered-By`, CORS only for `FRONTEND_ORIGIN`,
  100 KB JSON body limit.
- **Error hygiene** — one standard error format; no stack traces, SQL, table names or
  file paths in responses (details are logged on the server only).
- **Email** — plain text + HTML with every user value escaped; sent only to the student's
  stored address; an email failure never fails the request.
- **Secrets** — only in `backend/.env` (git-ignored); the database user has privileges on
  this one database only.

### HTTPS in production

The local demo runs on plain HTTP (`localhost`). In production the API **must** be served
over HTTPS only — for example behind a reverse proxy (Nginx, Apache, IIS) with a valid TLS
certificate — so tokens, passwords and medical documents are never sent in clear text.

---

## Folder structure

```
.
├── backend/                     NestJS API
│   ├── src/
│   │   ├── main.ts              bootstrap: prefix, helmet, CORS, body limits, validation
│   │   ├── app.module.ts        config, database, global guards and error filter
│   │   ├── config/              environment validation (fail fast)
│   │   ├── common/              decorators, guards, filters, pipes, DTOs, enums, utils
│   │   ├── database/            TypeORM options, naming strategy, CHECK constraints, seeds/
│   │   ├── auth/                login, register, me, JWT strategy
│   │   ├── users/               accounts
│   │   ├── students/            student profiles
│   │   ├── document-types/      document categories
│   │   ├── applications/        clearance applications and review
│   │   ├── medical-documents/   uploads and downloads
│   │   ├── medical-clearances/  clearance issuing and certificates
│   │   ├── certificates/        PDF generation (PDFKit)
│   │   └── mail/                email notification (Nodemailer)
│   ├── storage/uploads/         uploaded files (git-ignored)
│   ├── storage/certificates/    generated PDFs (git-ignored)
│   └── .env.example             environment template (placeholders only)
├── frontend/                    React + Vite SPA (optional, bonus)
├── database/                    phpMyAdmin export of the database
├── postman/                     Postman collection
└── README.md
```

Each feature module follows the same layers: `*.controller.ts` → `*.service.ts` →
`entities/*.entity.ts` (TypeORM repository), with request/response shapes in `dto/`.
