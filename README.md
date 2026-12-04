# GrievanceHub — Infrastructure Resolution Portal

A full-stack SLA-tracked contractor grievance redressal and escalation management portal built for road infrastructure projects. Contractors raise grievances against project packages, while Level 1–3 officers resolve them within strict IST working-day deadlines with automatic, atomic escalation.

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router (`frontend/`)
- **Backend:** Node.js, Express.js, Prisma ORM, JWT Auth, Multer (`backend/`)
- **Database:** PostgreSQL / Supabase (`backend/prisma/schema.prisma`)
- **Containerization & Hosting:** Docker Compose (`docker-compose.yml`), Vercel (`frontend/vercel.json`, `backend/vercel.json`)

---

## Core Capabilities

- **Role-Based Workspaces & Strict Isolation:**
  - **Contractor:** Raises grievances with package, category, subject, description, optional ₹ amount, reference number, and attachments; views and acts strictly on their own company's grievances. Cross-company access and `/internal-notes` return `403 Forbidden`.
  - **Level 1 (Package Engineer), Level 2 (Project Director), Level 3 (Chief Engineer):** Acknowledge, review, request clarifications, record private internal notes/attachments (never exposed to contractors), and issue official resolutions.
  - **Admin:** Manages routing rules, public holidays, officer leave alternates, audit trail, and the Dev Test Clock.
- **IST Working-Day SLA Engine (`backend/src/utils/slaEngine.js`):**
  - Level 1: **2 working days** to acknowledge, **7 working days** to resolve.
  - Level 2 & Level 3: **5 working days** each.
  - Skips Sundays, 2nd & 4th Saturdays, and database-configured holidays (IST).
  - Submissions after **18:00 IST** start counting from the next working day.
- **Clock Pause & Resume:**
  - Setting status to `Awaiting Contractor` pauses the SLA clock.
  - When the contractor replies, the current deadline shifts forward by the exact working days paused while preserving the original deadline.
- **Atomic Auto-Escalation & Persistence:**
  - Background scheduler (`backend/src/server.js`) and startup sweep (`backend/src/services/escalationService.js`) escalate overdue grievances `Level 1 → Level 2 → Level 3 → Breached` and auto-close `Resolved` grievances after 10 working days without dispute.
  - Uses PostgreSQL transactional compare-and-swap (`updateMany`) so two concurrent server instances never double-escalate, and persists deadlines and the Dev Test Clock (`SystemConfig`) across server restarts.
- **30-Day Duplicate Detection, Leave Alternates & Analytics:**
  - Warns contractors raising similar grievances on the same package and category within 30 days and allows linking.
  - Routes grievances arriving or escalating during an officer's scheduled leave to their named alternate while recording both names.
  - Tracks open grievances by level/category, working-day ageing buckets (`0–7`, `8–15`, `16–30`, `30+`), officer breach rates, notification outbox (in-app & email log), full audit trail, and CSV export.

---

## Project Structure

```text
.
├── docker-compose.yml         # One-command Postgres + Backend + Frontend stack
├── frontend/
│   ├── src/
│   │   ├── api/client.js      # Fetch client with JWT bearer auth
│   │   ├── components/        # AppShell sidebar/topbar, status & SLA badges
│   │   ├── context/           # AppProvider & useApp state/API integration
│   │   ├── pages/             # Login, Contractor/Officer dashboards, Raise, Details, Reports, Notifications, Admin, Help
│   │   └── utils/slaEngine.js # Client-side IST SLA display helpers
│   ├── nginx.conf             # SPA routing + /api reverse proxy for Docker
│   ├── vercel.json            # Vercel SPA rewrite rules
│   └── Dockerfile
└── backend/
    ├── prisma/
    │   ├── schema.prisma      # PostgreSQL/Supabase data model
    │   └── seed.js            # Idempotent sample data seeder
    ├── src/
    │   ├── routes/            # authRoutes, grievanceRoutes, adminRoutes, reportsRoutes
    │   ├── services/          # clockService, escalationService
    │   ├── middleware/        # JWT auth & role-based access control
    │   ├── utils/             # slaEngine, serializers
    │   └── app.js             # Express app & Vercel serverless entrypoint
    ├── tests/                 # SLA unit tests & RBAC/escalation integration tests
    ├── vercel.json            # Vercel buildCommand & daily escalation cron
    └── Dockerfile
```

---

## One-Command Start (Docker Compose with Sample Data)

Starts PostgreSQL, automatically pushes the Prisma schema, seeds sample users/packages/holidays/grievances (`GRV-2026-0001`–`0009`), and starts both backend and frontend:

```bash
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend Health Check:** `http://localhost:5000/api/health`

---

## Local Development (with Supabase)

1. **Configure and start the backend:**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env and set your Supabase DATABASE_URL, DIRECT_URL, and JWT_SECRET
   npm install
   npm run prisma:generate
   npm run prisma:push
   npm run prisma:seed
   npm run dev
   ```
2. **Start the frontend (in a second terminal):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Vite proxies `/api/*` requests to `http://localhost:5000` via `frontend/vite.config.js`.

---

## Demo Accounts

All seeded accounts use password `password123` (or one-click Demo Role Preview on the login screen):

| Role | Name | Email | Scope |
| :--- | :--- | :--- | :--- |
| Contractor | Rajesh Sharma | `rajesh.sharma@apcoinfra.in` | APCO Infratech (`PKG-01`–`03`) |
| Contractor | Karan Malhotra | `karan.malhotra@dilipbuildcon.in` | Dilip Buildcon (`PKG-01`) |
| Contractor | Suresh Iyer | `suresh.iyer@lntinfra.in` | Larsen & Toubro (`PKG-02`) |
| Level 1 Officer | Vikramaditya Nair | `vikram.nair@nhai-pmu.in` | `PKG-01`, `PKG-02` |
| Level 1 Officer | Arjun Verma | `arjun.verma@nhai-pmu.in` | `PKG-03` |
| Level 2 Officer | Ananya Deshmukh | `ananya.deshmukh@nhai-pmu.in` | Project Director |
| Level 3 Officer | S. K. Menon | `sk.menon@nhai-pmu.in` | Chief Engineer |
| Admin | Meera Kulkarni | `admin@nhai-pmu.in` | Routing, Holidays & Dev Clock |

---

## Key API Endpoints

- `GET /api/health` — Service and database connectivity status
- `POST /api/auth/login`, `GET /api/auth/me` — Authentication & session profile
- `GET /api/grievances`, `POST /api/grievances`, `GET /api/grievances/:id` — Scoped grievance register & creation
- `GET /api/grievances/check-duplicate` — 30-day duplicate check
- `POST /api/grievances/:id/{acknowledge|start-review|request-info|reply|resolve|accept|reopen}` — Lifecycle & SLA pause/resume transitions
- `GET|POST /api/grievances/:id/internal-notes` — Officer/Admin-only internal notes (`403` for contractors)
- `GET /api/admin/state`, `POST /api/admin/clock`, `PUT /api/admin/routing/:id`, `POST|DELETE /api/admin/holidays`, `POST /api/admin/leaves` — Admin & Dev Test Clock controls
- `GET /api/reports/summary`, `GET /api/reports/export`, `GET /api/reports/notifications` — Ageing metrics, CSV export, and outbox notifications
- `GET /api/cron/escalate` — Serverless escalation sweep trigger

---

## Testing & Verification

```bash
# Backend SLA & integration tests
cd backend && npm test

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

---

## Deploying to Vercel

Deploy `backend/` and `frontend/` as two separate Vercel projects from this repository:

1. **Backend Project** (Root Directory: `backend`)
   - Set environment variables: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN` (your frontend Vercel URL), and optionally `CRON_SECRET`.
2. **Frontend Project** (Root Directory: `frontend`)
   - Set environment variable: `VITE_API_BASE_URL=https://<your-backend-project>.vercel.app/api`.
