# Doing Steel Internal Hub Deployment

## Overview

This app is set up for a local or internal Windows deployment with:

- React + Vite frontend
- FastAPI backend
- JSON-file storage
- Local uploaded files
- FastAPI serving the built frontend from `dist`

For production or internal LAN use, run the backend and access the app through the backend server URL. The frontend build is served by FastAPI, so employees do not need a separate Vite server.

## Environment Files

### Frontend `.env`

File: `.env`

```env
VITE_API_BASE_URL=http://localhost:8000
```

Use this for local development when the Vite dev server runs separately from FastAPI.

### Frontend `.env.production`

File: `.env.production`

```env
VITE_API_BASE_URL=
```

Leave this blank for deployment. The built frontend will then call the API on the same origin that served the page, such as `http://SERVER-IP:8000`.

### Backend `backend/.env`

```env
ADMIN_PASSWORD=DSAdmin
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174
DATA_DIR=storage/data
UPLOAD_DIR=storage/uploads
BACKUP_DIR=storage/backups
ADMIN_AUDIT_LOG_RETENTION_DAYS=60
ADMIN_SESSION_MAX_AGE_SECONDS=43200
```

Before deploying to a company server, change `ADMIN_PASSWORD` to a company-specific password.

If you decide to run the frontend separately from another origin later, add that origin to `CORS_ALLOWED_ORIGINS`.

## Storage Layout

All runtime data is stored under backend-controlled folders:

- `backend/storage/data`
- `backend/storage/uploads`
- `backend/storage/backups`

Examples:

- Dashboard content: `backend/storage/data/dashboard.json`
- Form submissions: `backend/storage/data/form_submissions.json`
- Department document metadata: `backend/storage/data/department_documents.json`
- SDS metadata: `backend/storage/data/sds_library.json`
- Uploaded dashboard files: `backend/storage/uploads/dashboard_resources`
- Uploaded department documents: `backend/storage/uploads/department_documents`
- Uploaded SDS PDFs: `backend/storage/uploads/sds`

Do not store uploads inside `src`.

## Backend Setup

1. Open PowerShell.
2. Go to the project folder.
3. Confirm the backend virtual environment exists in `backend/.venv`.
4. Review `backend/.env`.
5. Run:

```powershell
.\backend\start_backend.ps1
```

The script will:

- activate the backend virtual environment
- install Python dependencies if needed
- start FastAPI on `0.0.0.0:8000`

Backend entrypoint:

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Frontend Build

To create a production frontend build:

```powershell
.\build_frontend.ps1
```

The script will:

- install npm dependencies if needed
- run `npm run build`

The build output goes to `dist`, and FastAPI serves that folder automatically.

## Local Development

Backend:

```powershell
.\backend\start_backend.ps1
```

Frontend dev server:

```powershell
npm run dev
```

In this mode:

- Vite runs on its dev port
- the frontend reads `VITE_API_BASE_URL` from `.env`
- FastAPI still runs on port `8000`

## Internal Server Deployment

1. Copy the project folder to the internal Windows machine or server.
2. Update `backend/.env`, especially `ADMIN_PASSWORD`.
3. Run `.\build_frontend.ps1`.
4. Run `.\backend\start_backend.ps1`.
5. Keep that terminal window open unless you later install the app as a Windows service.

Once the backend is running, users on the network can access the app through:

```text
http://SERVER-IP:8000
```

## Windows Internal Server Notes

- Open Windows Firewall for TCP port `8000` if other computers cannot connect.
- Find the server IP address with:

```powershell
ipconfig
```

- Have other computers browse to:

```text
http://SERVER-IP:8000
```

- If the app needs to stay up continuously, keep the terminal running until you later move it behind a Windows service, scheduled task, or service manager.

## Health Check

Backend health endpoint:

```text
GET /api/health
```

It reports:

- API running status
- whether the data directory exists
- whether the upload directory exists
- whether the backup directory exists
- whether the built frontend `dist` folder exists

## Backups

Admin backup endpoints:

- `POST /api/admin/backup/create`
- `GET /api/admin/backup`

The download endpoint creates a fresh zip archive and returns it for download.

Backups include:

- JSON data files
- uploaded files under `backend/storage/uploads`

Backup zip files are written under:

- `backend/storage/backups`

## What Not To Delete

Do not delete these unless you intentionally want to wipe or rebuild the app:

- `backend/storage/data`
- `backend/storage/uploads`
- `backend/storage/backups`
- `backend/.env`
- `dist` after a successful production build

If you remove `backend/storage/data`, you will lose saved dashboard content, form submissions, document metadata, tools metadata, and audit logs.
