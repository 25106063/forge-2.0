# FORGE Procurement System — Reference & Baseline Analysis

> **Note:** Chrome remote debugging (`DevToolsActivePort`) was not available during this session, so this specification is based on the baseline requirements in Steps 2–4 and the existing FORGE procurement domain.

## 1. Roles & Permissions (RBAC)
The system implements 8 roles:
- `admin`: Full access, manage users and roles, master data (departments, items, vendors), all reports, and full workflow visibility.
- `admin_lite`: Manage master data (departments, items, vendors) and view reports; cannot delete users or change `admin` roles.
- `requester`: Create Purchase Requests, view own requests, track status & notifications.
- `hod`: View pending requests for approval; approve or reject with remarks.
- `prochead`: Review HOD-approved requests; approve and assign to a `procofficer`.
- `procofficer`: Collect vendor quotations, compare quotes, select vendor, and issue Purchase Order (PO).
- `store`: View pending deliveries (POs issued), record Goods Receipt (GRN, partial or full).
- `accountant`: Verify 3-way match (PO + GRN + Invoice) and record payment (`Paid / Closed`).

## 2. Purchase Request Lifecycle
1. **Submitted** (`requester`): Auto-generated `PR-YYYY-XXXX` number, department, item lines (name, quantity, unit, estimated cost), justification, required-by date.
2. **Approved by HOD / Rejected** (`hod`): Approve or reject with remarks.
3. **Assigned** (`prochead`): Approve and assign to a procurement officer.
4. **PO Issued** (`procofficer`): Collect vendor quotations, compare, select vendor, and auto-generate `PO-YYYY-XXXX`.
5. **Received** (`store`): Record Goods Receipt (GRN) with partial/full quantity checks.
6. **Paid / Closed** (`accountant`): Verify 3-way match and record payment.

Every status change writes to an immutable **Audit Log** (`who`, `when`, `action`, `remarks`) displayed as a timeline on the PR detail view.
