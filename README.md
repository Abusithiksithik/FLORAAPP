# Floral ID Dashboard

Separate React + TypeScript frontend and Express + TypeScript backend.

## Project structure

- `client/` — React, TypeScript and Vite frontend.
- `server/` — Express, TypeScript API, PostgreSQL/PostGIS access, SQL schema and account seeding.
- The frontend never connects directly to PostgreSQL. Database credentials stay in `server/.env`.

## Local addresses

- Frontend: `http://localhost:7123/patients`
- Backend health: `http://127.0.0.1:8000/api/health`
- Vite proxies `/api` and `/uploads` to the backend on port 8000.

## Four dashboard accounts

The account usernames and application roles are fixed as follows:

| Username | Dashboard role |
|---|---|
| `flora_admin` | `system_admin` |
| `flora_chief_user` | `chief` |
| `flora_botanist_01` | `botanist` |
| `flora_botanist_02` | `botanist` |

Set the four `FLORA_*_PASSWORD` values in `server/.env` to the exact existing passwords you supplied. Do not change the usernames or password characters. The account seeder hashes each password using bcrypt (cost 12) and stores only the hash in `floral.app_user`.

Important distinction: PostgreSQL `ALTER ROLE ... PASSWORD` creates/changes database-login credentials. Dashboard login uses separate rows in `floral.app_user`; the seed script reuses the same username/password values for dashboard login but does not authenticate to PostgreSQL as those four roles. The API connects using `DATABASE_URL` only.

## Windows setup

### 1. Configure backend environment

Open PowerShell:

```powershell
cd C:\Users\abusi\OneDrive\Desktop\floral-id\server
Copy-Item .env.example .env
notepad .env
```

Set:
- `DATABASE_URL` to the existing database `flora2` on `127.0.0.1:5435`.
- `JWT_SECRET` to a random secret of at least 32 characters.
- The four `FLORA_*_PASSWORD` values to the exact passwords you want retained.
- Keep `PORT=8000`, `UPLOAD_DIR=./uploads`, `WEB_ORIGIN=http://localhost:7123`.

Install, build, initialize the separate application schema, seed the four dashboard users, and start the API:

```powershell
npm install
npm run build
npm run db:init
npm run accounts:seed
npm run dev
```

`db:init` creates/updates objects only in the `floral` schema. It does not drop, truncate, or rewrite the existing `public` tables.

### 2. Configure frontend

Open a second PowerShell window:

```powershell
cd C:\Users\abusi\OneDrive\Desktop\floral-id\client
npm install
npm run build
npm run dev
```

Open:

```text
http://localhost:7123/patients
```

Use the four usernames above and the exact passwords entered in `server/.env`.

## Role enforcement

- Authentication: JWT issued by the backend after bcrypt password verification.
- Password storage: bcrypt hashes only.
- API authorization: role checks run on the backend; hiding a menu in React is not the security boundary.
- Admin: full access and user management.
- Chief: confirmation, reopening, duplicate review and permitted status operations.
- Botanist: confirmation, duplicate review and permitted status operations.
- Disabled users cannot log in.
- Failed login attempts are rate-limited by temporary account lock after repeated failures.

## Existing data safety

The application uses the `floral` schema in the existing `flora2` database. It does not modify `public.notes_point`, `public.notes_attachments`, `public.flora_species_master`, or `public.app_users`. No old photo BYTEA migration is included. Keep a verified backup before any future data migration.

## Features and limitations

Included in this build: overview counts, plant record listing/search, plant creation with required photo, plant details, observations, name proposals and confirmation, duplicate review, species status editing, admin user creation/disable, soft-delete/restore, CSV export and CSV validation preview.

Not included as completed production functionality: QFieldCloud deployment/synchronization, interactive map tile integration, verified WCVP master import, XLSX import-and-save, full XLSX/GeoJSON/photo archive exports, and acceptance testing against your local database.

## Security notes

- Never share or commit `server/.env`.
- Do not expose PostgreSQL/PostGIS port 5435 to the public internet.
- For internet access, use HTTPS behind Cloudflare Tunnel or another approved reverse proxy; keep the database private.
- Credentials pasted into chats or included in shared archives should be rotated after setup.
