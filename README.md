# Forge 2.0

A username-and-password protected procurement workspace for purchase requests,
approvals, quotations, employee and vendor records, and goods-receipt stock
updates.

The production frontend is hosted on Vercel and the Django API on Render. The
deployed backend uses the configured PostgreSQL database. Local development
uses SQLite by default.

## Run locally on Windows

Open two PowerShell terminals from the project folder.

Backend:

```powershell
Set-Location .\backend
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

Frontend:

```powershell
Set-Location .\frontend
npm install
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Open **http://127.0.0.1:3001**. The Django API is available at
**http://127.0.0.1:8000** and the local SQLite database is stored at
`backend\db.sqlite3`.

Use **Employee Master** to add and maintain employee IDs, names, departments,
designations, and contact details. Use **Vendor Master** to maintain vendor
codes, names, contacts, registration IDs, and active status. Active vendor names
are suggested during quotation entry. The **Database** section shows purchase
requests, vendor quotations, workflow activity, and vendor records. Goods receipt
still updates the internal stock ledger; there is no separate inventory screen.
Customer and inventory screens are removed from the website; previously stored
records are retained in SQLite and are not displayed in the UI.
Overview metrics are calculated from real purchase requests. Before the first
request is entered, the dashboard shows an em dash rather than sample counts.

To populate a local workspace with clearly labeled sample workflow records, run
`python manage.py seed_demo_procurement` from `backend`. The command is
idempotent for the current year; every sample is marked `DEMO DATA ONLY`.

Sign in with an account created by an administrator. Public registration is
disabled; Admin and Admin Lite users can create accounts through the protected
user-management API. The workspace role selector chooses the workflow actor
used by the procurement interface.

### First administrator setup on Render Free

Render's Free plan does not provide Shell access. To create the first admin:

1. Generate a unique setup secret (for example, run
   `python -c "import secrets; print(secrets.token_urlsafe(32))"` locally).
2. Add it as `INITIAL_ADMIN_SETUP_TOKEN` in the Render backend's Environment
   settings and wait for the service to redeploy.
3. Visit `/setup-admin` on the deployed frontend. Enter the setup secret and
   the admin username and password there; do not share these secrets in chat.
4. After the account is created, remove `INITIAL_ADMIN_SETUP_TOKEN` from
   Render Environment. Setup also disables itself as soon as an admin exists.

## Workflow

Requestor purchase request → HOD approval → procurement review → officer
assignment and RFQ → requestor technical evaluation → accounts commercial
evaluation → COT comparison and vendor selection → procurement approval → HOD
vendor approval → purchase order → goods receipt and stock update → supplier
invoice.

Locally, requests, approval events, purchase orders, employee and vendor
records, received stock, and supplier invoices persist in SQLite. In production,
those records use the configured PostgreSQL database. Vendor quotation files
are limited to 10 MB and accepted only as PDF, Word, Excel, or CSV.
