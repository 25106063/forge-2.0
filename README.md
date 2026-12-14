# PurchaseDesk

A local-only purchase workflow for internal procurement. The application stores
requests, quotations, workflow history, employee and vendor records, and
goods-receipt stock updates in SQLite on the same computer. It does not connect
to a hosted database or publish a public website.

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

Open **http://127.0.0.1:3001** on this computer. The Django API is available at
**http://127.0.0.1:8000** and the SQLite database is stored at
`backend\db.sqlite3`. Quotation uploads are kept under
`backend\private_media\`; neither the database nor uploaded quotations are
served as public files.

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

The site is bound to the loopback interface and is not reachable by other
devices on your network. The role selector is for operating the local workflow;
it is not a user-account or identity-management system.

## Workflow

Requestor purchase request → HOD approval → procurement review → officer
assignment and RFQ → requestor technical evaluation → accounts commercial
evaluation → COT comparison and vendor selection → procurement approval → HOD
vendor approval → purchase order → goods receipt and stock update → supplier
invoice.

Requests, quotation documents, approval events, purchase orders, employee and
vendor records, received stock, and supplier invoices persist in the local
SQLite database. Vendor quotation files are limited to 10 MB and accepted only
as PDF, Word, Excel, or CSV.
