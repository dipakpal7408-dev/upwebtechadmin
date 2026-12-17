# UP Web Tech --- Business Management Platform (Since 2026)

> **Free, Self-Hostable Business Management & Client Delivery Platform for UP Web Tech**
> *Web Development • Apps • SEO • Digital Solutions*

---

## 🚀 Overview

The **UP Web Tech Business Management Platform** is a full-featured web application engineered to operate UP Web Tech's agency operations. It separates workflows into three dedicated, role-guarded portals:

1. **Admin Command Center**: Complete executive oversight, client CRM, developer/worker team allocation, project pipelines, task management, GST invoicing, expense ledger, and profit margin analysis.
2. **Worker Station**: Focused developer & designer portal for reviewing assigned deliverables, tracking sprint deadlines, updating task statuses (`TODO` → `IN_PROGRESS` → `IN_REVIEW`), and submitting work for QA review without exposing client billing or company margins.
3. **Client Portal**: Clean, non-technical customer experience featuring live staging website previews, visual 6-stage milestone roadmaps (`Requirements` → `Design` → `Development` → `Testing` → `Client Review` → `Live Deployment`), direct feedback/revision submission, and invoice receipts.

---

## 🛠️ Free Open-Source Tech Stack

- **Frontend & App Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling & UI**: Tailwind CSS v4, Lucide Icons
- **Relational Database**: PostgreSQL / Supabase Free Tier (`migrations/01_initial_schema.sql`)
- **Excel & Spreadsheet Engine**: SheetJS (`xlsx`) for column-validated XLSX import and 1-click export
- **Self-Hosting / Deployment**: Vercel (Frontend) + Supabase (PostgreSQL, Auth, Storage)

---

## 📦 Directory Structure

```text
up-web-tech-platform/
├── public/
│   └── logo.jpg               # Official UP Web Tech (Since 2026) emblem
├── migrations/
│   ├── 01_initial_schema.sql  # Full PostgreSQL relational schema & indexes
│   └── 02_seed_data.sql       # Initial demo dataset (Clients, Workers, Projects)
├── src/
│   ├── app/
│   │   ├── admin/             # Admin portal (dashboard, clients, workers, projects, etc.)
│   │   ├── worker/            # Developer & designer workspace
│   │   ├── client/            # Client review & invoice portal
│   │   ├── layout.tsx         # Global layout with branding & AuthProvider
│   │   └── page.tsx           # Multi-portal landing & role gateway
│   ├── components/
│   │   ├── branding/Logo.tsx  # Official UP Web Tech logo component
│   │   ├── layouts/           # Sidebar & Header components with role switcher
│   │   ├── excel/             # SheetJS import/export modals
│   │   └── ui/                # Status badges, cards, metrics
│   ├── lib/
│   │   ├── auth/              # Role-based auth provider
│   │   ├── db/store.ts        # Persistent relational data store & seed repository
│   │   └── excel/             # SheetJS Excel import/export pipelines
│   └── types/                 # Strict TypeScript models
├── .env.example
└── README.md
```

---

## ⚡ Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 👥 Demo Personas & Credentials

The platform comes pre-seeded with realistic records for instant testing:

| Role | Name | Email | Focus |
|---|---|---|---|
| **Super Admin** | UP Web Tech Admin | `admin@upwebtech.com` | Complete access, financials, Excel import/export |
| **Worker** | Rahul Sharma (EMP-001) | `rahul@upwebtech.com` | Lead Full-Stack Dev (Assigned e-commerce project) |
| **Worker** | Priya Patel (EMP-002) | `priya@upwebtech.com` | Senior UI/UX Designer (Zenith Hotel Suite) |
| **Worker** | Amit Verma (EMP-003) | `amit@upwebtech.com` | DevOps & Backend (Nexa Fleet GPS route) |
| **Client** | Vikram Malhotra | `vikram@apolloretail.in` | Apollo Retail Mart (E-commerce Store) |
| **Client** | Sneha Reddy | `sneha@nexalogistics.com` | Nexa Logistics (Fleet Tracking SaaS) |
| **Client** | Rohit Khanna | `rohit@zenithhospitality.com` | Zenith Grand Hotel (Luxury Resort Site) |

**Important:** These are preview personas only. The current role selector is a demo convenience, not password-based authentication. Workspace routes now require an explicitly selected active demo persona and no longer silently open as Super Admin. Do not expose this preview build to real client data until Supabase Auth, server-side authorization, and database Row Level Security policies are configured.

---

## 📊 Database Migration & Supabase Setup

To connect to a live Supabase PostgreSQL database:
1. Create a free project on [Supabase](https://supabase.com).
2. Open the **SQL Editor** in Supabase and paste the contents of:
   - `migrations/01_initial_schema.sql` (Creates all tables, foreign keys, and indexes)
   - `migrations/02_seed_data.sql` (Populates initial business records)
   - `migrations/03_supabase_auth_rls.sql` (Links Supabase Auth users to app profiles and enables scoped RLS policies)
   - `migrations/04_service_requests.sql` (Adds private client work-request intake and staff review policies)
   - `migrations/05_super_admin_user_management.sql` (Restricts user and role changes to SUPER_ADMIN)
   - `migrations/06_service_request_project_conversion.sql` (Converts accepted requests into projects)
   - `migrations/07_project_worker_assignment.sql` (Securely assigns projects to linked worker accounts)
   - `migrations/08_worker_task_review_workflow.sql` (Worker task updates, deliverable submission, admin approval/change requests, and a client-safe progress view)
   - `migrations/09_private_project_file_storage.sql` (Private 25 MB project-files bucket with client/assigned-worker/staff access policies)
   - `migrations/10_project_messaging.sql` (Project conversation access limited to owning clients, assigned active workers, and staff)
   - `migrations/11_project_message_notifications.sql` (Creates in-app notifications for other project participants when a message is sent)
   - `migrations/12_harden_table_grants.sql` (Restricts direct browser-role table privileges)
   - `migrations/13_store_parity_and_rpcs.sql` (Adds the operational schema parity and guarded database RPCs)
   - `migrations/14_restrict_public_rpc_execution.sql` (Removes unintended public execution rights from privileged RPCs)
   - `migrations/15_secure_client_progress_view.sql` (Introduces the client-safe progress view)
   - `migrations/16_move_client_progress_rpc_private.sql` (Moves the progress helper into the private schema and scopes grants)
   - `migrations/17_consolidate_staff_rls_policies.sql` (Consolidates staff RLS write policies and preserves worker task restrictions)
3. Copy your project URL and Anon Key into `.env.local`:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://xyzcompany.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJh...
   ```




**Migration order matters:** apply every migration from `01` through `17` exactly once and in numeric order before running the security regression SQL. Migrations `12`–`17` are part of the current security baseline; stopping at `11` leaves the database behind the application code. Do not run demo seed data against a production database.

### Database security verification

After applying migrations 01-17 in order, run `migrations/tests/security_regression.sql` in the Supabase SQL Editor. This read-only check verifies that operational tables have Row Level Security enabled, browser roles have neither payment-write policies nor direct payment-table mutation grants, and privileged RPC execute permissions plus pinned `search_path` settings are checked. It raises an exception if a check fails and does not modify application data or schema.

Do not run the demo seed migration against a production database. Keep payment processing disabled until a separately reviewed payment design, webhook verification, reconciliation, and explicit launch approval are completed.


Migration 09 creates a private `project-files` bucket with a 25 MB per-file limit and project-scoped object policies. Files are not publicly accessible; browser uploads must use keys shaped as `<project-uuid>/<auth-user-uuid>/<file-name>`. Apply the migration in Supabase before attempting uploads. The client project workspace and assigned worker task cards now include a private file panel for upload/list/download. Uploads enforce the bucket's 25 MB limit and MIME allowlist in the browser as well as the storage bucket; downloads use 60-second signed URLs. Apply migration 09 before using this panel. Apply migrations 10 and 11 to enable secure project messaging and in-app message notifications. A dedicated file metadata catalogue, antivirus scanning, and admin-wide file moderation remain pending.

## Current implementation status

- Admin, Worker, and Client workspaces are separate and protected by role checks in the UI.
- `/auth` provides the Supabase email/password sign-in and client registration interface; live authentication requires the Supabase setup above.
- Demo persona selection is explicit; there is no automatic Super Admin session.
- Client pages only display records matching the selected client account.
- Invoice creation and receivables tracking are available in preview mode. **Payment processing is intentionally locked**; no live money movement or payment gateway is enabled.
- Live project views are available at `/admin/live-projects`, `/worker/live-projects`, and `/client/live-projects`; access is scoped by database RLS. Worker assignment uses the secure RPC in migration 07.
- `/admin/messages`, `/client/messages`, and `/worker/messages` share a project-wise conversation UI. Migration 10 scopes reads and sends to project participants and limits message text to 5,000 characters. Migration 11 creates in-app notifications for other participants. Attachments, email/SMS, and real-time push are not enabled yet.
- `/admin/notifications`, `/client/notifications`, and `/worker/notifications` provide a signed-in account inbox with unread filtering, per-item read state, and mark-all-read. Notification queries are restricted to the current profile and depend on the existing notifications table RLS policies.
- `/worker/tasks` reads assigned tasks from Supabase and supports start, block, progress notes, deliverable links, review submission, and project file upload/download. `/client/live-projects` includes the same private project file panel. Storage access remains enforced by migration 09 RLS policies; apply that migration before using uploads. `/admin/tasks` supports live task assignment and approve/request-changes review actions after migration 08. `/client/live-projects` reads task titles/status from a narrow client-safe view; worker notes, submission URLs, and admin feedback are not exposed to clients.
- The current operational store still powers several legacy preview screens. It is not yet a complete production multi-user database.

## Production launch checklist

Before onboarding real users, configure Supabase Auth and user profiles, enforce authorization with PostgreSQL Row Level Security (RLS), move business data access behind trusted server-side operations, add audit logging and backups, and run a complete production build/security review. Never place a Supabase service-role key in a `NEXT_PUBLIC_*` variable.
