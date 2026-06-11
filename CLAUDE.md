# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

KelvoxComply is a CBK (Central Bank of Kenya) compliance platform for Kenyan MFIs (Microfinance Institutions). It has a React frontend and a FastAPI backend (Python).

## Commands

### Frontend (run from `frontend/`)
```
npm run dev       # start dev server on :5173 (proxies /api → :8000)
npm run build     # production build to dist/
npm run lint      # eslint
npm run preview   # preview production build
```

### Backend (run from `backend/`)
```
# Activate venv first:
.\venv\Scripts\Activate.ps1          # Windows PowerShell

# Run the API server (once main.py exists):
uvicorn main:app --reload --port 8000
```

## Architecture

**Frontend** (`frontend/src/`):
- `App.jsx` — router, `Layout` (TopNav + Sidebar), route definitions. All MFI-scoped routes follow `/mfi/:mfiId/<section>`.
- `auth/AuthContext.jsx` — JWT auth via `localStorage` key `kc_token`; exposes `useAuth()` hook with `{ user, token, login, logout, loading }`.
- `auth/PrivateRoute.jsx` — redirects unauthenticated users to `/login`.
- `api/client.js` — axios instance with base URL `/api/v1`, auto-attaches Bearer token, redirects to `/login` on 401. All API functions are exported from here.
- `pages/` — one file per route: `Login`, `MFISetup` (index `/`), `Dashboard`, `UploadData`, `CBKReport`, `AMLMonitor`, `ComplianceCalendar`, `AdminUsers`.

**Backend** (`backend/`):
- Python venv exists; source code not yet written. Expected to be a FastAPI app exposing `/api/v1/` routes as called by the frontend.
- Key API surface (from `client.js`): auth (`/auth/login`, `/auth/me`), MFIs CRUD, CSV uploads, dashboard metrics + NPL trend, AML flagging + STR marking, compliance calendar, CBK PDF/preview reports.

**Auth roles**: `admin` (sees "Manage Users" nav link, purple badge) vs regular users (blue badge).

**Dev proxy**: Vite proxies `/api` → `http://localhost:8000`, so frontend and backend run separately in dev.
