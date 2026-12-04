# Grievance-portal

**GrievanceHub: Infrastructure Resolution Portal** — Full-stack contractor grievance redressal and SLA tracking portal for road infrastructure projects.

## Stack
- **Frontend**: React, Vite, Tailwind CSS, React Router (`frontend/`)
- **Backend**: Node.js, Express.js, Prisma ORM, PostgreSQL / Supabase (`backend/`)

## Features
- Role-based portals for **Contractors**, **Level 1–3 Officers**, and **Admins**
- **IST Working-Day SLA Engine** skipping Sundays, 2nd & 4th Saturdays, DB holidays, and after-18:00 IST cutoffs
- **Pause/Resume Clock** during `Awaiting Contractor` clarifications
- **Atomic Auto-Escalation** (`L1 → L2 → L3 → Breached`) & 10-working-day auto-closure
- **Dev Test Clock**, routing matrix, holiday calendar, officer leave alternates, notification outbox, audit trail, and ageing analytics

## One-Command Start (Docker Compose with Sample Data)
```bash
docker compose up --build
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api/health`
- Automatically starts PostgreSQL, pushes the Prisma schema, seeds sample data (`GRV-2026-0001`–`0009`, users, packages, routing rules, holidays), and launches both servers.

## Local Development (with Supabase)
```bash
# Backend
cd backend
cp .env.example .env   # Add your Supabase DATABASE_URL & DIRECT_URL
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
npm run dev

# Frontend (second terminal)
cd frontend
npm install
npm run dev
```

## Deploy on Vercel (Frontend + Backend)
Deploy `backend/` and `frontend/` as two Vercel projects from this repository:

1. **Backend Vercel Project** (Root Directory: `backend`)
   - Uses [backend/api/index.js](backend/api/index.js) and [backend/vercel.json](backend/vercel.json)
   - Environment variables:
     - `DATABASE_URL` (Supabase Transaction Pooler URI)
     - `DIRECT_URL` (Supabase Direct/Session URI)
     - `JWT_SECRET`
     - `FRONTEND_ORIGIN` (your deployed frontend Vercel URL, e.g. `https://grievancehub.vercel.app`)
2. **Frontend Vercel Project** (Root Directory: `frontend`)
   - Uses [frontend/vercel.json](frontend/vercel.json) for SPA routing
   - Environment variable:
     - `VITE_API_BASE_URL` = `https://<your-backend-project>.vercel.app/api`
