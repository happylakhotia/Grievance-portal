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

## Setup
```bash
# Backend
cd backend
cp .env.example .env   # Add your Supabase DATABASE_URL & DIRECT_URL
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
npm run dev

# Frontend
cd ../frontend
npm install
npm run dev
```
