"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../lib/api-client";

const roles = [
  { value: "requestor", label: "Requestor" },
  { value: "hod", label: "Head of department" },
  { value: "procurement", label: "Procurement" },
  { value: "officer", label: "Procurement officer" },
  { value: "accountant", label: "Accountant" },
  { value: "stores", label: "Goods receiving" },
] as const;

const stages = [
  ["hod_approval", "HOD approval"],
  ["procurement_review", "Procurement review"],
  ["officer_assignment", "Officer assignment"],
  ["rfq", "Request for quotation"],
  ["technical_evaluation", "Technical evaluation"],
  ["commercial_evaluation", "Accounts commercial evaluation"],
  ["quote_comparison", "COT comparison / vendor selection"],
  ["procurement_approval", "Procurement approval"],
  ["hod_vendor_approval", "HOD vendor approval"],
  ["purchase_order", "Purchase order"],
  ["goods_received", "Goods receipt / stock update"],
  ["supplier_invoice", "Supplier invoice"],
] as const;

type Role = (typeof roles)[number]["value"];
type Quote = {
  id: number;
  vendor_name: string;
  quote_number: string;
  amount: string;
  delivery_days: number;
  document_name: string;
  technical_score: number | null;
  technical_notes: string;
  commercial_notes: string;
};
type WorkflowEvent = {
  actor_name: string;
  actor_role: string;
  action: string;
  note: string;
  created_at: string;
};
type PurchaseRequest = {
  id: number;
  request_number: string;
  title: string;
  description: string;
  department: string;
  category: string;
  quantity: number;
  estimated_amount: string;
  priority: string;
  stage: string;
  stage_label: string;
  requested_by_name: string;
  assigned_officer_name: string;
  purchase_order_number: string;
  invoice_number: string;
  invoice_amount: string | null;
  quantity_received: number | null;
  selected_quote_id: number | null;
  selected_vendor: string;
  created_at: string;
  updated_at: string;
  quotes: Quote[];
  events: WorkflowEvent[];
};
type Employee = {
  id: number;
  employee_id: string;
  full_name: string;
  department: string;
  designation: string;
  email: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
type Vendor = {
  id: number;
  vendor_code: string;
  vendor_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  tax_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
type ApiResult<T> = { results: T[] };
type DatabaseTableKey = "requests" | "quotes" | "activity" | "vendors";
type DatabaseRow = { id: string; cells: string[]; request?: PurchaseRequest };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(`/api/procurement${path}`, {
    ...init,
    useProxy: true,
  });
}

function money(value: string | number | null) {
  if (value === null) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function roleLabel(role: string) {
  return roles.find((item) => item.value === role)?.label ?? role;
}

function currentQueueStage(role: Role) {
  const stageByRole: Record<Role, string[]> = {
    requestor: ["rfq", "technical_evaluation"],
    hod: ["hod_approval", "hod_vendor_approval"],
    procurement: [
      "procurement_review",
      "officer_assignment",
      "rfq",
      "quote_comparison",
      "procurement_approval",
      "purchase_order",
    ],
    officer: ["rfq"],
    accountant: ["commercial_evaluation", "supplier_invoice"],
    stores: ["goods_received"],
  };
  return stageByRole[role];
}

export default function ProcurementWorkspace() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [activeRole, setActiveRole] = useState<Role>("requestor");
  const [actorName, setActorName] = useState("");
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequest | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [showCreateVendor, setShowCreateVendor] = useState(false);
  const [tab, setTab] = useState<"overview" | "requests" | "database" | "employees" | "vendors">("overview");
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const [requestData, employeeData, vendorData] = await Promise.all([
      api<ApiResult<PurchaseRequest>>("/requests/"),
      api<ApiResult<Employee>>("/employees/"),
      api<ApiResult<Vendor>>("/vendors/"),
    ]);
    setRequests(requestData.results);
    setEmployees(employeeData.results);
    setVendors(vendorData.results);
    setSelectedRequest((current) =>
      current ? requestData.results.find((item) => item.id === current.id) ?? null : null,
    );
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<ApiResult<PurchaseRequest>>("/requests/"),
      api<ApiResult<Employee>>("/employees/"),
      api<ApiResult<Vendor>>("/vendors/"),
    ])
      .then(([requestData, employeeData, vendorData]) => {
        if (!active) return;
        setRequests(requestData.results);
        setEmployees(employeeData.results);
        setVendors(vendorData.results);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load procurement data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeRoleInfo = roles.find((item) => item.value === activeRole) ?? roles[0];
  const hasRequests = requests.length > 0;
  const openCount = requests.filter((item) => !["complete", "rejected"].includes(item.stage)).length;
  const waitingCount = requests.filter((item) => currentQueueStage(activeRole).includes(item.stage)).length;
  const sourcingCount = requests.filter((item) =>
    ["rfq", "technical_evaluation", "commercial_evaluation", "quote_comparison"].includes(item.stage),
  ).length;
  const filteredRequests = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesQuery =
        !normalized ||
        [item.request_number, item.title, item.department, item.requested_by_name]
          .some((value) => value.toLowerCase().includes(normalized));
      const matchesStage = stageFilter === "all" || item.stage === stageFilter;
      return matchesQuery && matchesStage;
    });
  }, [requests, query, stageFilter]);

  function changeRole(value: Role) {
    setActiveRole(value);
    setActorName("");
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!actorName.trim()) {
      setError("Enter your name in the operator field before submitting a request.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const created = await api<PurchaseRequest>("/requests/", {
        method: "POST",
        body: JSON.stringify({
          actor_role: activeRole,
          actor_name: actorName,
          title: formData.get("title"),
          description: formData.get("description"),
          department: formData.get("department"),
          category: formData.get("category"),
          quantity: formData.get("quantity"),
          estimated_amount: formData.get("estimated_amount"),
          priority: formData.get("priority"),
        }),
      });
      await refresh();
      setShowCreate(false);
      setSelectedRequest(created);
      setTab("requests");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit request.");
    } finally {
      setBusy(false);
    }
  }

  async function submitEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api<Employee>("/employees/", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      });
      await refresh();
      setShowCreateEmployee(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not add employee.");
    } finally {
      setBusy(false);
    }
  }

  async function updateEmployeeStatus(employeeId: number, isActive: boolean) {
    setBusy(true);
    setError("");
    try {
      await api<Employee>(`/employees/${employeeId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      });
      await refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update employee status.");
    } finally {
      setBusy(false);
    }
  }

  async function submitVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api<Vendor>("/vendors/", {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      });
      await refresh();
      setShowCreateVendor(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not add vendor.");
    } finally {
      setBusy(false);
    }
  }

  async function updateVendorStatus(vendorId: number, isActive: boolean) {
    setBusy(true);
    setError("");
    try {
      await api<Vendor>(`/vendors/${vendorId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: isActive }),
      });
      await refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update vendor status.");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(requestId: number, action: string, values: Record<string, string | number> = {}) {
    if (!actorName.trim()) {
      setError("Enter your name in the operator field before taking a workflow action.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await api<PurchaseRequest>(`/requests/${requestId}/actions/`, {
        method: "POST",
        body: JSON.stringify({
          actor_role: activeRole,
          actor_name: actorName,
          action,
          ...values,
        }),
      });
      await refresh();
      setSelectedRequest(updated);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not update this request.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadQuote(event: FormEvent<HTMLFormElement>, requestId: number) {
    event.preventDefault();
    if (!actorName.trim()) {
      setError("Enter your name in the operator field before uploading a quotation.");
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("actor_role", activeRole);
    formData.set("actor_name", actorName);
    setBusy(true);
    setError("");
    try {
      const updated = await api<PurchaseRequest>(`/requests/${requestId}/quotes/`, {
        method: "POST",
        body: formData,
      });
      await refresh();
      setSelectedRequest(updated);
      form.reset();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload quotation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="pd-shell">
      <aside className="pd-sidebar">
        <a className="pd-brand" href="/workspace" aria-label="Purchase Desk home">
          <span className="pd-brand-mark">P</span>
          <span>Purchase<span>Desk</span></span>
        </a>
        <div className="pd-workspace-label">WORKSPACE</div>
        <nav className="pd-nav" aria-label="Main navigation">
          <button className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>
            <span className="pd-nav-icon">⌂</span> Overview
          </button>
          <button className={tab === "requests" ? "active" : ""} onClick={() => setTab("requests")}>
            <span className="pd-nav-icon">▤</span> Purchase requests
            <span className="pd-nav-count">{requests.length}</span>
          </button>
          <button className={tab === "employees" ? "active" : ""} onClick={() => setTab("employees")}>
            <span className="pd-nav-icon">♙</span> Employee Master
            <span className="pd-nav-count">{employees.length}</span>
          </button>
          <button className={tab === "vendors" ? "active" : ""} onClick={() => setTab("vendors")}>
            <span className="pd-nav-icon">▣</span> Vendor Master
            <span className="pd-nav-count">{vendors.length}</span>
          </button>
          <button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}>
            <span className="pd-nav-icon">▧</span> Database
          </button>
        </nav>
        <div className="pd-sidebar-bottom">
          <span className="pd-local-indicator" />
          <div><strong>Signed-in workspace</strong><small>Data is stored securely</small></div>
        </div>
      </aside>

      <section className="pd-main">
        <header className="pd-topbar">
          <div className="pd-breadcrumb">Procurement <span>/</span> {tab === "overview" ? "Overview" : tab === "requests" ? "Requests" : tab === "database" ? "Database" : tab === "employees" ? "Employee Master" : "Vendor Master"}</div>
          <div className="pd-profile">
            <label htmlFor="pd-role">Working as</label>
            <select id="pd-role" value={activeRole} onChange={(event) => changeRole(event.target.value as Role)}>
              {roles.map((role) => <option value={role.value} key={role.value}>{role.label}</option>)}
            </select>
            <input
              className="pd-actor-name"
              aria-label="Operator name"
              placeholder="Your name"
              value={actorName}
              onChange={(event) => setActorName(event.target.value)}
              maxLength={120}
            />
            <span className="pd-avatar">{actorName.trim().slice(0, 1).toUpperCase() || "?"}</span>
            <button
              className="pd-signout"
              onClick={() => {
                window.localStorage.removeItem("access_token");
                window.localStorage.removeItem("refresh_token");
                window.localStorage.removeItem("token");
                window.location.href = "/";
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="pd-content">
          {error && <div className="pd-alert" role="alert"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}

          {tab === "overview" && (
            <>
              <section className="pd-welcome">
                <div>
                  <div className="pd-eyebrow"><span /> PROCUREMENT WORKSPACE</div>
                  <h1>{actorName ? `Good day, ${actorName.split(" ")[0]}.` : "Good day."}</h1>
                  <p>Track every purchase from request to supplier invoice, in one place.</p>
                </div>
                {activeRole === "requestor" && <button className="pd-primary" onClick={() => setShowCreate(true)}><b>＋</b> New purchase request</button>}
              </section>

              <section className="pd-metrics" aria-label="Procurement summary">
                <Metric label="All requests" value={hasRequests ? requests.length : "—"} note={hasRequests ? "Across all departments" : "No real purchase requests yet"} mark="▤" />
                <Metric label="Open requests" value={hasRequests ? openCount : "—"} note={hasRequests ? "In the workflow" : "Updates after the first request"} mark="↗" />
                <Metric label="My queue" value={hasRequests ? waitingCount : "—"} note={hasRequests ? `${activeRoleInfo.label} actions` : "Calculated from assigned workflow steps"} mark="◷" accent />
                <Metric label="In sourcing" value={hasRequests ? sourcingCount : "—"} note={hasRequests ? "Quotes and evaluations" : "Updates when sourcing begins"} mark="⌕" />
              </section>

              <section className="pd-section pd-workflow-card">
                <div className="pd-section-head">
                  <div><span className="pd-eyebrow">HOW IT MOVES</span><h2>One clear purchase workflow</h2></div>
                  <span className="pd-secure-tag"><span /> CONNECTED DATABASE</span>
                </div>
                <div className="pd-workflow-strip">
                  {[
                    ["01", "Purchase request", "Requestor"],
                    ["02", "HOD approval", "HOD"],
                    ["03", "Procurement review", "Procurement"],
                    ["04", "Officer assignment", "Procurement"],
                    ["05", "RFQ / quotations", "Procurement officer"],
                    ["06", "Technical evaluation", "Requestor"],
                    ["07", "Commercial evaluation", "Accounts"],
                    ["08", "COT comparison statement / vendor selection", "Accounts / Procurement"],
                    ["09", "Procurement approval", "Procurement"],
                    ["10", "HOD vendor approval", "HOD"],
                    ["11", "Purchase order", "Procurement"],
                    ["12", "GR / stock update", "Stores"],
                    ["13", "Supplier invoice", "Accounts"],
                  ].map(([number, label, owner]) => (
                    <div className="pd-workflow-step" key={number}>
                      <span className="pd-workflow-number">{number}</span>
                      <strong>{label}</strong>
                      <small>{owner}</small>
                    </div>
                  ))}
                </div>
              </section>

              <RequestList
                requests={filteredRequests.slice(0, 5)}
                loading={loading}
                query={query}
                setQuery={setQuery}
                stageFilter={stageFilter}
                setStageFilter={setStageFilter}
                onSelect={setSelectedRequest}
                onViewAll={() => setTab("requests")}
                compact
              />

              <footer className="pd-footer">
                <span>PurchaseDesk <i>·</i> Internal procurement</span>
                <span>Loopback only <i>·</i> No cloud database</span>
              </footer>
            </>
          )}

          {tab === "requests" && (
            <>
              <section className="pd-page-heading">
                <div><div className="pd-eyebrow">PURCHASING</div><h1>Purchase requests</h1><p>Review and move requests through each approval stage.</p></div>
                {activeRole === "requestor" && <button className="pd-primary" onClick={() => setShowCreate(true)}><b>＋</b> New request</button>}
              </section>
              <RequestList
                requests={filteredRequests}
                loading={loading}
                query={query}
                setQuery={setQuery}
                stageFilter={stageFilter}
                setStageFilter={setStageFilter}
                onSelect={setSelectedRequest}
                onViewAll={() => undefined}
              />
            </>
          )}

          {tab === "database" && (
            <DatabaseExplorer
              requests={requests}
              vendors={vendors}
              loading={loading}
              onSelectRequest={setSelectedRequest}
            />
          )}

          {tab === "employees" && (
            <>
              <section className="pd-page-heading">
                <div>
                  <div className="pd-eyebrow">PEOPLE & ORGANIZATION</div>
                  <h1>Employee Master</h1>
                  <p>Maintain employee IDs, designations, departments, and contact details for procurement assignments.</p>
                </div>
                <button className="pd-primary" onClick={() => setShowCreateEmployee(true)}><b>＋</b> Add employee</button>
              </section>
              <EmployeeDirectory
                employees={employees}
                loading={loading}
                busy={busy}
                onStatusChange={updateEmployeeStatus}
              />
            </>
          )}

          {tab === "vendors" && (
            <>
              <section className="pd-page-heading">
                <div>
                  <div className="pd-eyebrow">SUPPLIER DIRECTORY</div>
                  <h1>Vendor Master</h1>
                  <p>Maintain vendor contacts and registration details for quotation and sourcing workflows.</p>
                </div>
                <button className="pd-primary" onClick={() => setShowCreateVendor(true)}><b>＋</b> Add vendor</button>
              </section>
              <VendorDirectory
                vendors={vendors}
                loading={loading}
                busy={busy}
                onStatusChange={updateVendorStatus}
              />
            </>
          )}
        </div>
      </section>

      {showCreate && (
        <div className="pd-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
          <section className="pd-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title">
            <div className="pd-dialog-head"><div><span className="pd-eyebrow">REQUESTOR</span><h2 id="create-title">New purchase request</h2></div><button className="pd-close" onClick={() => setShowCreate(false)} aria-label="Close">×</button></div>
            <form className="pd-form" onSubmit={submitRequest}>
              <label>Item or service<input name="title" required maxLength={160} placeholder="e.g. Network switches" /></label>
              <div className="pd-form-row">
                <label>Department<input name="department" required maxLength={120} placeholder="e.g. IT" /></label>
                <label>Category<input name="category" required maxLength={80} placeholder="e.g. Equipment" /></label>
              </div>
              <div className="pd-form-row">
                <label>Quantity<input name="quantity" type="number" min="1" required /></label>
                <label>Estimated total (₹)<input name="estimated_amount" type="number" min="0.01" step="0.01" required placeholder="0.00" /></label>
              </div>
              <label>Priority<select name="priority" defaultValue="normal"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
              <label>Business need<textarea name="description" rows={3} maxLength={5000} required placeholder="Describe what is needed and why." /></label>
              <div className="pd-form-hint">Submitted by {actorName || "you"} · routed to the HOD for approval.</div>
              <div className="pd-form-actions"><button type="button" className="pd-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button className="pd-primary" disabled={busy}>{busy ? "Submitting…" : "Submit request"}</button></div>
            </form>
          </section>
        </div>
      )}

      {showCreateEmployee && (
        <div className="pd-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreateEmployee(false); }}>
          <section className="pd-dialog" role="dialog" aria-modal="true" aria-labelledby="employee-create-title">
            <div className="pd-dialog-head">
              <div><span className="pd-eyebrow">EMPLOYEE MASTER</span><h2 id="employee-create-title">Add employee</h2></div>
              <button className="pd-close" onClick={() => setShowCreateEmployee(false)} aria-label="Close">×</button>
            </div>
            <form className="pd-form" onSubmit={submitEmployee}>
              <div className="pd-form-row">
                <label>Employee ID<input name="employee_id" required maxLength={32} /></label>
                <label>Full name<input name="full_name" required maxLength={160} /></label>
              </div>
              <div className="pd-form-row">
                <label>Department<input name="department" required maxLength={120} /></label>
                <label>Designation<input name="designation" required maxLength={120} /></label>
              </div>
              <div className="pd-form-row">
                <label>Email (optional)<input name="email" type="email" maxLength={254} /></label>
                <label>Phone (optional)<input name="phone" type="tel" maxLength={40} /></label>
              </div>
              <div className="pd-form-actions">
                <button type="button" className="pd-secondary" onClick={() => setShowCreateEmployee(false)}>Cancel</button>
                <button className="pd-primary" disabled={busy}>{busy ? "Saving…" : "Add employee"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showCreateVendor && (
        <div className="pd-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreateVendor(false); }}>
          <section className="pd-dialog" role="dialog" aria-modal="true" aria-labelledby="vendor-create-title">
            <div className="pd-dialog-head">
              <div><span className="pd-eyebrow">VENDOR MASTER</span><h2 id="vendor-create-title">Add vendor</h2></div>
              <button className="pd-close" onClick={() => setShowCreateVendor(false)} aria-label="Close">×</button>
            </div>
            <form className="pd-form" onSubmit={submitVendor}>
              <div className="pd-form-row">
                <label>Vendor code<input name="vendor_code" required maxLength={32} placeholder="e.g. VEN-001" /></label>
                <label>Vendor name<input name="vendor_name" required maxLength={160} /></label>
              </div>
              <label>Contact person (optional)<input name="contact_person" maxLength={120} /></label>
              <div className="pd-form-row">
                <label>Email (optional)<input name="email" type="email" maxLength={254} /></label>
                <label>Phone (optional)<input name="phone" type="tel" maxLength={40} /></label>
              </div>
              <div className="pd-form-row">
                <label>Tax / registration ID (optional)<input name="tax_id" maxLength={64} /></label>
                <label>Address (optional)<textarea name="address" rows={2} maxLength={1000} /></label>
              </div>
              <div className="pd-form-actions">
                <button type="button" className="pd-secondary" onClick={() => setShowCreateVendor(false)}>Cancel</button>
                <button className="pd-primary" disabled={busy}>{busy ? "Saving…" : "Add vendor"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedRequest && (
        <RequestDetail
          request={selectedRequest}
          employees={employees}
          vendors={vendors}
          activeRole={activeRole}
          actorName={actorName}
          busy={busy}
          onClose={() => setSelectedRequest(null)}
          onAction={runAction}
          onUpload={uploadQuote}
        />
      )}
    </main>
  );
}

function Metric({ label, value, note, mark, accent = false }: { label: string; value: number | string; note: string; mark: string; accent?: boolean }) {
  return <article className={`pd-metric${accent ? " pd-metric-accent" : ""}`}><div className="pd-metric-top"><span>{label}</span><i>{mark}</i></div><strong>{value}</strong><small>{note}</small></article>;
}

function RequestList({
  requests,
  loading,
  query,
  setQuery,
  stageFilter,
  setStageFilter,
  onSelect,
  onViewAll,
  compact = false,
}: {
  requests: PurchaseRequest[];
  loading: boolean;
  query: string;
  setQuery: (value: string) => void;
  stageFilter: string;
  setStageFilter: (value: string) => void;
  onSelect: (request: PurchaseRequest) => void;
  onViewAll: () => void;
  compact?: boolean;
}) {
  return (
    <section className="pd-section">
      <div className="pd-section-head">
        <div><span className="pd-eyebrow">{compact ? "LATEST ACTIVITY" : "WORK QUEUE"}</span><h2>{compact ? "Recent requests" : "All purchase requests"}</h2></div>
        {compact && <button className="pd-text-button" onClick={onViewAll}>View all <span>→</span></button>}
      </div>
      <div className="pd-toolbar">
        <label className="pd-search"><span>⌕</span><input aria-label="Search requests" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search request, item, department…" /></label>
        <select aria-label="Filter by stage" value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}><option value="all">All stages</option>{stages.map(([value, label]) => <option value={value} key={value}>{label}</option>)}<option value="complete">Complete</option><option value="rejected">Rejected</option></select>
      </div>
      {loading ? <div className="pd-list-loading">Loading your workspace…</div> : requests.length ? (
        <div className="pd-table-wrap"><table className="pd-table"><thead><tr><th>Request</th><th>Department</th><th>Est. amount</th><th>Stage</th><th>Priority</th><th>Updated</th><th /></tr></thead><tbody>
          {requests.map((item) => <tr key={item.id} className="pd-click-row" onClick={() => onSelect(item)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter") onSelect(item); }}>
            <td><div className="pd-request-cell"><span className="pd-request-icon">{item.title.slice(0, 1).toUpperCase()}</span><div><strong>{item.title}</strong><small>{item.request_number} · {item.requested_by_name}</small></div></div></td>
            <td>{item.department}</td><td className="pd-amount">{money(item.estimated_amount)}</td>
            <td><StageBadge stage={item.stage} label={item.stage_label} /></td>
            <td><span className={`pd-priority pd-priority-${item.priority}`}>{item.priority}</span></td>
            <td>{dateLabel(item.updated_at)}</td><td className="pd-row-arrow">↗</td>
          </tr>)}
        </tbody></table></div>
      ) : <EmptyState title={query || stageFilter !== "all" ? "No matching requests" : "No purchase requests yet"} message={query || stageFilter !== "all" ? "Try a different search or stage filter." : "Create a request to begin the approval and sourcing workflow."} />}
    </section>
  );
}

function StageBadge({ stage, label }: { stage: string; label: string }) {
  const style = stage === "complete" ? "complete" : stage === "rejected" ? "rejected" : "active";
  return <span className={`pd-stage pd-stage-${style}`}><i />{label}</span>;
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return <div className="pd-empty"><span className="pd-empty-mark">▤</span><strong>{title}</strong><p>{message}</p></div>;
}

function EmployeeDirectory({
  employees,
  loading,
  busy,
  onStatusChange,
}: {
  employees: Employee[];
  loading: boolean;
  busy: boolean;
  onStatusChange: (employeeId: number, isActive: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const filteredEmployees = employees.filter((employee) =>
    [
      employee.employee_id,
      employee.full_name,
      employee.department,
      employee.designation,
      employee.email,
      employee.phone,
    ].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())),
  );

  return (
    <section className="pd-section">
      <div className="pd-section-head">
        <div><span className="pd-eyebrow">EMPLOYEE REGISTER</span><h2>{employees.length} {employees.length === 1 ? "employee" : "employees"}</h2></div>
        <span className="pd-secure-tag"><span /> CONNECTED DATABASE</span>
      </div>
      <div className="pd-toolbar">
        <label className="pd-search"><span>⌕</span><input aria-label="Search employees" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, name, department, or contact…" /></label>
      </div>
      {loading ? (
        <div className="pd-list-loading">Loading employee master…</div>
      ) : filteredEmployees.length ? (
        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead><tr><th>Employee ID</th><th>Employee</th><th>Designation</th><th>Department</th><th>Contact</th><th>Status</th></tr></thead>
            <tbody>
              {filteredEmployees.map((employee) => (
                <tr key={employee.id}>
                  <td><strong>{employee.employee_id}</strong></td>
                  <td><div className="pd-request-cell"><span className="pd-request-icon">{employee.full_name.slice(0, 1).toUpperCase()}</span><div><strong>{employee.full_name}</strong></div></div></td>
                  <td>{employee.designation}</td>
                  <td>{employee.department}</td>
                  <td><div className="pd-contact-lines">{employee.email && <span>{employee.email}</span>}{employee.phone && <span>{employee.phone}</span>}</div></td>
                  <td>
                    <select
                      className={`pd-employee-status ${employee.is_active ? "active" : "inactive"}`}
                      aria-label={`Status for ${employee.full_name}`}
                      value={employee.is_active ? "active" : "inactive"}
                      disabled={busy}
                      onChange={(event) => onStatusChange(employee.id, event.target.value === "active")}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={search ? "No matching employees" : "No employees added yet"}
          message={search ? "Try another search term." : "Add an employee to start building the employee master."}
        />
      )}
    </section>
  );
}

function VendorDirectory({
  vendors,
  loading,
  busy,
  onStatusChange,
}: {
  vendors: Vendor[];
  loading: boolean;
  busy: boolean;
  onStatusChange: (vendorId: number, isActive: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const filteredVendors = vendors.filter((vendor) =>
    [
      vendor.vendor_code,
      vendor.vendor_name,
      vendor.contact_person,
      vendor.email,
      vendor.phone,
      vendor.tax_id,
      vendor.address,
    ].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())),
  );

  return (
    <section className="pd-section">
      <div className="pd-section-head">
        <div><span className="pd-eyebrow">VENDOR REGISTER</span><h2>{vendors.length} {vendors.length === 1 ? "vendor" : "vendors"}</h2></div>
        <span className="pd-secure-tag"><span /> CONNECTED DATABASE</span>
      </div>
      <div className="pd-toolbar">
        <label className="pd-search"><span>⌕</span><input aria-label="Search vendors" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search code, name, contact, or tax ID…" /></label>
      </div>
      {loading ? (
        <div className="pd-list-loading">Loading vendor master…</div>
      ) : filteredVendors.length ? (
        <div className="pd-table-wrap">
          <table className="pd-table">
            <thead><tr><th>Vendor code</th><th>Vendor</th><th>Contact person</th><th>Email / phone</th><th>Tax / registration ID</th><th>Address</th><th>Status</th></tr></thead>
            <tbody>
              {filteredVendors.map((vendor) => (
                <tr key={vendor.id}>
                  <td><strong>{vendor.vendor_code}</strong></td>
                  <td><div className="pd-request-cell"><span className="pd-request-icon">{vendor.vendor_name.slice(0, 1).toUpperCase()}</span><div><strong>{vendor.vendor_name}</strong></div></div></td>
                  <td>{vendor.contact_person || "—"}</td>
                  <td><div className="pd-contact-lines">{vendor.email && <span>{vendor.email}</span>}{vendor.phone && <span>{vendor.phone}</span>}{!vendor.email && !vendor.phone && "—"}</div></td>
                  <td>{vendor.tax_id || "—"}</td>
                  <td className="pd-vendor-address">{vendor.address || "—"}</td>
                  <td>
                    <select
                      className={`pd-vendor-status ${vendor.is_active ? "active" : "inactive"}`}
                      aria-label={`Status for ${vendor.vendor_name}`}
                      value={vendor.is_active ? "active" : "inactive"}
                      disabled={busy}
                      onChange={(event) => onStatusChange(vendor.id, event.target.value === "active")}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={search ? "No matching vendors" : "No vendors added yet"}
          message={search ? "Try another search term." : "Add a vendor to start building the vendor master. Active vendor names will be suggested during quotation entry."}
        />
      )}
    </section>
  );
}

function DatabaseExplorer({
  requests,
  vendors,
  loading,
  onSelectRequest,
}: {
  requests: PurchaseRequest[];
  vendors: Vendor[];
  loading: boolean;
  onSelectRequest: (request: PurchaseRequest) => void;
}) {
  const [activeTable, setActiveTable] = useState<DatabaseTableKey>("requests");
  const [search, setSearch] = useState("");

  const quoteRows = requests.flatMap((request) =>
    request.quotes.map((quote) => ({
      id: `${request.id}-${quote.id}`,
      request,
      cells: [
        quote.quote_number,
        quote.vendor_name,
        request.request_number,
        money(quote.amount),
        `${quote.delivery_days} days`,
        quote.technical_score === null ? "Pending" : `${quote.technical_score}/100`,
        quote.commercial_notes || "Pending",
        quote.document_name || "No document",
      ],
    })),
  );
  const activityRows = requests
    .flatMap((request) =>
      request.events.map((event, index) => ({
        id: `${request.id}-${event.created_at}-${index}`,
        request,
        cells: [
          new Date(event.created_at).toLocaleString("en-IN"),
          request.request_number,
          event.action,
          event.actor_name,
          event.actor_role,
          event.note || "—",
        ],
      })),
    )
    .sort((left, right) => right.cells[0].localeCompare(left.cells[0]));

  const tables: {
    key: DatabaseTableKey;
    label: string;
    columns: string[];
    rows: DatabaseRow[];
  }[] = [
    {
      key: "requests",
      label: "Purchase requests",
      columns: ["Request number", "Item / service", "Department", "Requestor", "Stage", "Qty", "Estimated value", "Created"],
      rows: requests.map((request) => ({
        id: String(request.id),
        request,
        cells: [
          request.request_number,
          request.title,
          request.department,
          request.requested_by_name,
          request.stage_label,
          String(request.quantity),
          money(request.estimated_amount),
          dateLabel(request.created_at),
        ],
      })),
    },
    {
      key: "quotes",
      label: "Vendor quotes",
      columns: ["Quote number", "Vendor", "Purchase request", "Quoted total", "Delivery", "Technical", "Commercial review", "Attachment"],
      rows: quoteRows,
    },
    {
      key: "activity",
      label: "Workflow activity",
      columns: ["Date and time", "Purchase request", "Action", "Operator", "Role", "Notes"],
      rows: activityRows,
    },
    {
      key: "vendors",
      label: "Vendor master",
      columns: ["Vendor code", "Vendor name", "Contact person", "Email", "Phone", "Tax / registration ID", "Status"],
      rows: vendors.map((vendor) => ({
        id: `vendor-${vendor.id}`,
        cells: [
          vendor.vendor_code,
          vendor.vendor_name,
          vendor.contact_person || "—",
          vendor.email || "—",
          vendor.phone || "—",
          vendor.tax_id || "—",
          vendor.is_active ? "Active" : "Inactive",
        ],
      })),
    },
  ];
  const active = tables.find((table) => table.key === activeTable) ?? tables[0];
  const filteredRows = active.rows.filter((row) =>
    row.cells.join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  const counts = {
    requests: requests.length,
    quotes: quoteRows.length,
    activity: activityRows.length,
    vendors: vendors.length,
  };

  return (
    <>
      <section className="pd-page-heading">
        <div>
          <div className="pd-eyebrow">LOCAL SQLITE</div>
          <h1>Database explorer</h1>
          <p>Browse the records stored by this procurement workspace.</p>
        </div>
        <span className="pd-secure-tag"><span /> PRIVATE · READ ONLY</span>
      </section>
      <section className="pd-db-summary" aria-label="Database table counts">
        {tables.map((table) => (
          <button
            type="button"
            className={`pd-db-summary-card${activeTable === table.key ? " active" : ""}`}
            key={table.key}
            onClick={() => { setActiveTable(table.key); setSearch(""); }}
          >
            <span>{table.label}</span>
            <strong>{counts[table.key]}</strong>
            <small>records</small>
          </button>
        ))}
      </section>
      <section className="pd-section pd-db-browser">
        <div className="pd-db-toolbar">
          <div className="pd-db-tabs" role="tablist" aria-label="Database tables">
            {tables.map((table) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeTable === table.key}
                className={activeTable === table.key ? "active" : ""}
                key={table.key}
                onClick={() => { setActiveTable(table.key); setSearch(""); }}
              >
                {table.label}<span>{counts[table.key]}</span>
              </button>
            ))}
          </div>
          <label className="pd-search"><span>⌕</span><input aria-label={`Search ${active.label}`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${active.label.toLowerCase()}…`} /></label>
        </div>
        <div className="pd-db-table-title">
          <div><strong>{active.label}</strong><span>{filteredRows.length} {filteredRows.length === 1 ? "record" : "records"}</span></div>
          <small>Read-only view · updates when workflow records change</small>
        </div>
        {loading ? (
          <div className="pd-list-loading">Loading local database records…</div>
        ) : filteredRows.length ? (
          <div className="pd-table-wrap">
            <table className="pd-table">
              <thead><tr>{active.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr
                    className={row.request ? "pd-click-row" : ""}
                    key={row.id}
                    onClick={() => row.request && onSelectRequest(row.request)}
                    tabIndex={row.request ? 0 : undefined}
                    onKeyDown={(event) => {
                      if (row.request && event.key === "Enter") onSelectRequest(row.request);
                    }}
                  >
                    {row.cells.map((cell, index) => <td key={`${row.id}-${index}`}>{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={search ? "No matching records" : `No ${active.label.toLowerCase()} yet`}
            message={search ? "Try another search term." : "Records appear here as you use the procurement workflow."}
          />
        )}
      </section>
    </>
  );
}

function RequestDetail({
  request,
  employees,
  vendors,
  activeRole,
  actorName,
  busy,
  onClose,
  onAction,
  onUpload,
}: {
  request: PurchaseRequest;
  employees: Employee[];
  vendors: Vendor[];
  activeRole: Role;
  actorName: string;
  busy: boolean;
  onClose: () => void;
  onAction: (requestId: number, action: string, values?: Record<string, string | number>) => void;
  onUpload: (event: FormEvent<HTMLFormElement>, requestId: number) => void;
}) {
  const stageIndex = stages.findIndex(([key]) => key === request.stage);
  const active = request.stage !== "complete" && request.stage !== "rejected";
  const actor = { actor_name: actorName, actor_role: activeRole };
  const action = (name: string, values?: Record<string, string | number>) => onAction(request.id, name, values);

  return (
    <div className="pd-overlay pd-detail-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="pd-detail" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="pd-detail-top"><span className="pd-eyebrow">PURCHASE REQUEST</span><button className="pd-close" onClick={onClose} aria-label="Close request details">×</button></div>
        <div className="pd-detail-title"><span className="pd-request-icon pd-request-icon-large">{request.title.slice(0, 1).toUpperCase()}</span><div><h2 id="detail-title">{request.title}</h2><span>{request.request_number} <i>·</i> Submitted {dateLabel(request.created_at)}</span></div></div>
        <StageBadge stage={request.stage} label={request.stage_label} />
        {active && <div className="pd-progress"><div className="pd-progress-track"><span style={{ width: `${Math.max(4, ((stageIndex + 1) / stages.length) * 100)}%` }} /></div><div className="pd-progress-meta"><span>Step {Math.max(stageIndex + 1, 1)} of {stages.length}</span><span>{stages[stageIndex]?.[1]}</span></div></div>}

        <div className="pd-detail-facts">
          <Fact label="Department" value={request.department} /><Fact label="Category" value={request.category} />
          <Fact label="Quantity" value={String(request.quantity)} /><Fact label="Estimated value" value={money(request.estimated_amount)} />
          <Fact label="Requestor" value={request.requested_by_name} /><Fact label="Priority" value={request.priority} />
          {request.assigned_officer_name && <Fact label="Assigned officer" value={request.assigned_officer_name} />}
          {request.purchase_order_number && <Fact label="Purchase order" value={request.purchase_order_number} />}
          {request.invoice_number && <Fact label="Supplier invoice" value={`${request.invoice_number} · ${money(request.invoice_amount)}`} />}
        </div>
        <div className="pd-detail-description"><span className="pd-eyebrow">BUSINESS NEED</span><p>{request.description}</p></div>

        {request.quotes.length > 0 && <section className="pd-detail-section"><div className="pd-inline-heading"><h3>{request.stage === "quote_comparison" ? "Accounts COT comparison statement" : "Vendor quotations"}</h3><span>{request.quotes.length} received</span></div>
          {request.stage === "quote_comparison" ? (
            <QuoteComparisonStatement
              quotes={request.quotes}
              activeRole={activeRole}
              busy={busy}
              onSelect={(quoteId) => action("select_vendor", { ...actor, quote_id: quoteId })}
            />
          ) : <div className="pd-quote-list">{request.quotes.map((quote) => <article className={`pd-quote${request.selected_quote_id === quote.id ? " pd-quote-selected" : ""}`} key={quote.id}>
            <div className="pd-quote-head"><div><strong>{quote.vendor_name}</strong><small>{quote.quote_number} · {quote.delivery_days} day delivery</small></div><b>{money(quote.amount)}</b></div>
            {quote.document_name && <div className="pd-document">▧ <span>{quote.document_name}</span></div>}
            {quote.technical_score !== null && <div className="pd-evaluation-line"><span>Technical</span><b>{quote.technical_score}/100</b>{quote.technical_notes && <small>{quote.technical_notes}</small>}</div>}
            {quote.commercial_notes && <div className="pd-evaluation-line"><span>Commercial</span><small>{quote.commercial_notes}</small></div>}
            {request.selected_quote_id === quote.id && <span className="pd-selected-label">Selected vendor</span>}
            {activeRole === "requestor" && actorName.trim().toLowerCase() === request.requested_by_name.toLowerCase() && ["rfq", "technical_evaluation"].includes(request.stage) && quote.technical_score === null && <TechnicalEvaluation quote={quote} busy={busy} onSubmit={(score, note) => action("evaluate_technical", { ...actor, quote_id: quote.id, technical_score: score, note })} />}
            {activeRole === "accountant" && request.stage === "commercial_evaluation" && !quote.commercial_notes && <CommercialEvaluation quote={quote} busy={busy} onSubmit={(note) => action("evaluate_commercial", { ...actor, quote_id: quote.id, note })} />}
          </article>)}</div>}
        </section>}

        <ActionPanel request={request} employees={employees} vendors={vendors} activeRole={activeRole} actorName={actorName} busy={busy} actor={actor} action={action} onUpload={onUpload} />

        <section className="pd-detail-section pd-history"><div className="pd-inline-heading"><h3>Activity</h3><span>{request.events.length} events</span></div>
          {request.events.length ? <ol>{request.events.map((event, index) => <li key={`${event.created_at}-${index}`}><i /><div><strong>{event.action}</strong><span>{event.actor_name} · {event.actor_role}</span>{event.note && <small>{event.note}</small>}<time>{new Date(event.created_at).toLocaleString("en-IN")}</time></div></li>)}</ol> : <p className="pd-muted">No activity recorded.</p>}
        </section>
      </aside>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><span>{label}</span><strong>{value}</strong></div>;
}

function QuoteComparisonStatement({
  quotes,
  activeRole,
  busy,
  onSelect,
}: {
  quotes: Quote[];
  activeRole: Role;
  busy: boolean;
  onSelect: (quoteId: number) => void;
}) {
  return (
    <div className="pd-table-wrap">
      <table className="pd-table pd-comparison-table" aria-label="COT comparison statement">
        <thead><tr><th>Vendor</th><th>Quote reference</th><th>Quoted total</th><th>Delivery</th><th>Technical score</th><th>Accounts review</th><th>Decision</th></tr></thead>
        <tbody>
          {quotes.map((quote) => (
            <tr key={quote.id}>
              <td><strong>{quote.vendor_name}</strong><small>{quote.document_name || "Quotation uploaded"}</small></td>
              <td>{quote.quote_number}</td>
              <td className="pd-amount">{money(quote.amount)}</td>
              <td>{quote.delivery_days} days</td>
              <td>{quote.technical_score === null ? "Pending" : `${quote.technical_score}/100`}</td>
              <td className="pd-comparison-notes">{quote.commercial_notes}</td>
              <td>{activeRole === "procurement" ? <button className="pd-secondary pd-small-button" disabled={busy} onClick={() => onSelect(quote.id)}>Select vendor</button> : "Procurement selection"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActionPanel({
  request,
  employees,
  vendors,
  activeRole,
  actorName,
  busy,
  actor,
  action,
  onUpload,
}: {
  request: PurchaseRequest;
  employees: Employee[];
  vendors: Vendor[];
  activeRole: Role;
  actorName: string;
  busy: boolean;
  actor: { actor_name: string; actor_role: Role };
  action: (name: string, values?: Record<string, string | number>) => void;
  onUpload: (event: FormEvent<HTMLFormElement>, requestId: number) => void;
}) {
  const button = (label: string, name: string, tone: "primary" | "secondary" = "primary") => (
    <button className={tone === "primary" ? "pd-primary" : "pd-secondary"} disabled={busy} onClick={() => action(name, actor)}>{busy ? "Saving…" : label}</button>
  );
  let content = <div className="pd-action-wait"><span>◷</span><div><strong>Waiting for the next step</strong><small>{request.stage_label} · assigned to {request.stage === "rfq" ? request.assigned_officer_name || "Procurement" : "the responsible role"}</small></div></div>;

  if (request.stage === "hod_approval" && activeRole === "hod") {
    content = <div className="pd-action-buttons">{button("Approve request", "approve_hod")}<button className="pd-danger-button" disabled={busy} onClick={() => action("reject_hod", actor)}>Reject</button></div>;
  } else if (request.stage === "procurement_review" && activeRole === "procurement") {
    content = <>{<p>Review the request details, then accept it for officer assignment.</p>}{button("Accept for sourcing", "review_procurement")}</>;
  } else if (request.stage === "officer_assignment" && activeRole === "procurement") {
    content = <AssignmentForm employees={employees} busy={busy} onSubmit={(name) => action("assign_officer", { ...actor, officer_name: name })} />;
  } else if (request.stage === "rfq" && ["procurement", "officer"].includes(activeRole)) {
    const assigned = activeRole === "procurement" || actorName.trim().toLowerCase() === request.assigned_officer_name.toLowerCase();
    content = assigned ? <QuoteUpload requestId={request.id} vendors={vendors} busy={busy} onSubmit={onUpload} /> : <p className="pd-muted">This quotation request is assigned to {request.assigned_officer_name}.</p>;
  } else if (["rfq", "technical_evaluation"].includes(request.stage) && request.quotes.length && activeRole === "requestor" && actorName.trim().toLowerCase() === request.requested_by_name.toLowerCase()) {
    content = <p>Score each supplier quotation above. The request moves to commercial evaluation once every quote is assessed.</p>;
  } else if (request.stage === "commercial_evaluation" && activeRole === "accountant") {
    content = <p>Review the supplier pricing above and record commercial notes for each technically evaluated quotation.</p>;
  } else if (request.stage === "quote_comparison" && activeRole === "procurement") {
    content = <p>Compare the evaluated offers above and select the recommended vendor for approval.</p>;
  } else if (request.stage === "procurement_approval" && activeRole === "procurement") {
    content = <>{<p>Selected vendor: <strong>{request.selected_vendor || "Not selected"}</strong>. Approve the comparison statement.</p>}{button("Approve comparison", "approve_procurement")}</>;
  } else if (request.stage === "hod_vendor_approval" && activeRole === "hod") {
    content = <div className="pd-action-buttons">{button("Approve selected vendor", "approve_vendor")}<button className="pd-danger-button" disabled={busy} onClick={() => action("reject_vendor", actor)}>Reject vendor</button></div>;
  } else if (request.stage === "purchase_order" && activeRole === "procurement") {
    content = <>{<p>Vendor approved: <strong>{request.selected_vendor}</strong>. Create the purchase order.</p>}{button("Create purchase order", "create_purchase_order")}</>;
  } else if (request.stage === "goods_received" && activeRole === "stores") {
    content = <GoodsReceiptForm busy={busy} max={request.quantity} onSubmit={(quantity) => action("receive_goods", { ...actor, quantity_received: quantity })} />;
  } else if (request.stage === "supplier_invoice" && activeRole === "accountant") {
    content = <InvoiceForm busy={busy} onSubmit={(number, amount) => action("record_invoice", { ...actor, invoice_number: number, invoice_amount: amount })} />;
  } else if (request.stage === "complete") {
    content = <div className="pd-complete-note"><span>✓</span><div><strong>Procurement complete</strong><small>Goods received and supplier invoice recorded.</small></div></div>;
  } else if (request.stage === "rejected") {
    content = <div className="pd-rejected-note"><strong>Request rejected</strong><small>This workflow is closed.</small></div>;
  }

  return <section className="pd-action-panel"><div className="pd-inline-heading"><div><span className="pd-eyebrow">NEXT ACTION</span><h3>{request.stage_label}</h3></div><span className="pd-role-chip">{roleLabel(activeRole)}</span></div><div className="pd-action-content">{content}</div></section>;
}

function AssignmentForm({ employees, busy, onSubmit }: { employees: Employee[]; busy: boolean; onSubmit: (name: string) => void }) {
  const [name, setName] = useState("");
  const activeEmployees = employees.filter((employee) => employee.is_active);
  return <form className="pd-inline-form" onSubmit={(event) => { event.preventDefault(); onSubmit(name); }}><label>Assign procurement officer<input list="pd-employee-options" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} placeholder="Officer name" /></label>{activeEmployees.length > 0 && <datalist id="pd-employee-options">{activeEmployees.map((employee) => <option key={employee.id} value={employee.full_name}>{employee.employee_id} · {employee.designation}</option>)}</datalist>}<button className="pd-primary" disabled={busy}>{busy ? "Assigning…" : "Assign and issue RFQ"}</button></form>;
}

function QuoteUpload({ requestId, vendors, busy, onSubmit }: { requestId: number; vendors: Vendor[]; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>, requestId: number) => void }) {
  const activeVendors = vendors.filter((vendor) => vendor.is_active);
  return <form className="pd-inline-form" onSubmit={(event) => onSubmit(event, requestId)}>
    <div className="pd-form-row"><label>Vendor<input name="vendor_name" list="pd-vendor-options" required maxLength={160} />{activeVendors.length > 0 && <datalist id="pd-vendor-options">{activeVendors.map((vendor) => <option key={vendor.id} value={vendor.vendor_name}>{vendor.vendor_code}</option>)}</datalist>}</label><label>Quote reference<input name="quote_number" required maxLength={80} /></label></div>
    <div className="pd-form-row"><label>Quoted total (₹)<input name="amount" type="number" min="0.01" step="0.01" required /></label><label>Delivery days<input name="delivery_days" type="number" min="0" required /></label></div>
    <label className="pd-file-input">Quotation document<input name="document" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv" required /><small>PDF, Word, Excel or CSV · max 10 MB</small></label>
    <button className="pd-primary" disabled={busy}>{busy ? "Uploading…" : "Upload vendor quote"}</button>
  </form>;
}

function TechnicalEvaluation({ quote, busy, onSubmit }: { quote: Quote; busy: boolean; onSubmit: (score: number, note: string) => void }) {
  const [score, setScore] = useState(quote.technical_score?.toString() ?? "");
  const [note, setNote] = useState(quote.technical_notes);
  return <form className="pd-eval-form" onSubmit={(event) => { event.preventDefault(); onSubmit(Number(score), note); }}>
    <label>Technical score (0–100)<input type="number" min="0" max="100" required value={score} onChange={(event) => setScore(event.target.value)} /></label>
    <label>Requestor assessment<textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="How well does the offer meet the requirement?" /></label>
    <button className="pd-secondary pd-small-button" disabled={busy}>{busy ? "Saving…" : "Save technical review"}</button>
  </form>;
}

function CommercialEvaluation({ quote, busy, onSubmit }: { quote: Quote; busy: boolean; onSubmit: (note: string) => void }) {
  const [note, setNote] = useState(quote.commercial_notes);
  return <form className="pd-eval-form" onSubmit={(event) => { event.preventDefault(); onSubmit(note); }}>
    <label>Accountant's commercial review<textarea rows={2} required value={note} onChange={(event) => setNote(event.target.value)} placeholder="Price, terms, taxes and commercial observations" /></label>
    <button className="pd-secondary pd-small-button" disabled={busy}>{busy ? "Saving…" : "Save commercial review"}</button>
  </form>;
}

function GoodsReceiptForm({ busy, max, onSubmit }: { busy: boolean; max: number; onSubmit: (quantity: number) => void }) {
  const [quantity, setQuantity] = useState(String(max));
  return <form className="pd-inline-form pd-inline-short" onSubmit={(event) => { event.preventDefault(); onSubmit(Number(quantity)); }}><label>Quantity received (ordered: {max})<input type="number" min="1" max={max} required value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label><button className="pd-primary" disabled={busy}>{busy ? "Recording…" : "Record goods receipt"}</button><small>GR automatically updates the stock ledger.</small></form>;
}

function InvoiceForm({ busy, onSubmit }: { busy: boolean; onSubmit: (number: string, amount: string) => void }) {
  const [number, setNumber] = useState("");
  const [amount, setAmount] = useState("");
  return <form className="pd-inline-form pd-inline-short" onSubmit={(event) => { event.preventDefault(); onSubmit(number, amount); }}><label>Supplier invoice number<input required maxLength={80} value={number} onChange={(event) => setNumber(event.target.value)} /></label><label>Invoice amount (₹)<input type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : "Record supplier invoice"}</button></form>;
}
