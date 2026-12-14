"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api-client";

interface DashboardSummary {
  role: string;
  pr: { total: number; complete: number };
  approvals: { total: number; hod: number; head: number; final: number };
  pipeline_value: number;
  po: { total: number; stock_items: number };
  rfq: { open: number; unassigned_prs: number };
  evals: { tech: number; comm: number };
  cs: { total: number; ready: number };
  three_way_match: { exceptions: number; total: number };
  employees: number;
  departments: number;
  payments: { total_paid: number; settled: number };
}

function formatINR(amount: number): string {
  return `Rs ${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wakingUp, setWakingUp] = useState(false);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    setWakingUp(false);
    try {
      const res = await apiRequest<DashboardSummary>("/api/dashboard/summary/", {
        onWakingUp: () => setWakingUp(true),
      });
      setData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard.";
      setError(msg);
    } finally {
      setLoading(false);
      setWakingUp(false);
    }
  }, []);

  useEffect(() => {
    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem("access_token") || window.localStorage.getItem("token")
        : null;
    if (!token) {
      window.location.href = "/";
      return;
    }
    fetchSummary();
  }, [fetchSummary]);

  function handleSignOut() {
    window.localStorage.removeItem("access_token");
    window.localStorage.removeItem("refresh_token");
    window.localStorage.removeItem("token");
    window.location.href = "/";
  }

  const role = data?.role || "requester";
  const cards = data
    ? [
        {
          code: "PR",
          color: "#2563eb",
          bg: "#dbeafe",
          value: String(data.pr.total),
          label: "Total Requisitions",
          caption: `${data.pr.complete} Complete`,
        },
        {
          code: "APR",
          color: "#d97706",
          bg: "#fef3c7",
          value: String(data.approvals.total),
          label: "Pending Approvals",
          caption: `HOD: ${data.approvals.hod} | Head: ${data.approvals.head} | Final: ${data.approvals.final}`,
        },
        {
          code: "₹",
          color: "#059669",
          bg: "#d1fae5",
          value: formatINR(data.pipeline_value),
          label: "Total Estimated Pipeline Value",
          caption: "Across active requisitions",
        },
        {
          code: "PO",
          color: "#7c3aed",
          bg: "#ede9fe",
          value: String(data.po.total),
          label: "Purchase Orders",
          caption: `Stock Items: ${data.po.stock_items}`,
        },
        {
          code: "RFQ",
          color: "#0284c7",
          bg: "#e0f2fe",
          value: String(data.rfq.open),
          label: "Open RFQs",
          caption: `Unassigned PRs: ${data.rfq.unassigned_prs}`,
        },
        {
          code: "EVL",
          color: "#ea580c",
          bg: "#ffedd5",
          value: String(data.evals.tech + data.evals.comm),
          label: "Pending Evaluations",
          caption: `Tech: ${data.evals.tech} | Comm: ${data.evals.comm}`,
        },
        {
          code: "CS",
          color: "#4f46e5",
          bg: "#e0e7ff",
          value: String(data.cs.total),
          label: "Comparative Statements",
          caption: `Ready: ${data.cs.ready}`,
        },
        {
          code: "3WM",
          color: "#dc2626",
          bg: "#fee2e2",
          value: String(data.three_way_match.exceptions),
          label: "Invoices Exceptions / Hold",
          caption: `Total: ${data.three_way_match.total}`,
        },
        {
          code: "EMP",
          color: "#0d9488",
          bg: "#ccfbf1",
          value: String(data.employees),
          label: "Total Employees",
          caption: "Employee Master",
        },
        {
          code: "DEP",
          color: "#64748b",
          bg: "#f1f5f9",
          value: String(data.departments),
          label: "Active Departments",
          caption: "Organization units",
        },
        {
          code: "PAY",
          color: "#16a34a",
          bg: "#dcfce7",
          value: formatINR(data.payments.total_paid),
          label: "Total Paid",
          caption: `${data.payments.settled} Settled`,
        },
      ]
    : [];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f8fafc", color: "#0f172a", fontFamily: "system-ui, sans-serif" }}>
      <aside style={{ width: 240, background: "#0f172a", color: "#f8fafc", padding: "24px 16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: "0.08em", color: "#a3e635", marginBottom: 24 }}>
            FORGE
          </div>
          <nav style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
            <a href="/dashboard" style={{ padding: "8px 12px", borderRadius: 8, background: "#1e293b", color: "#fff", textDecoration: "none" }}>
              Dashboard & Reports
            </a>
            <a href="/workspace" style={{ padding: "8px 12px", borderRadius: 8, color: "#cbd5e1", textDecoration: "none" }}>
              Procurement Workspace
            </a>
          </nav>
        </div>
        <button
          onClick={handleSignOut}
          style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #334155", background: "transparent", color: "#f8fafc", cursor: "pointer", textAlign: "left" }}
        >
          Sign out
        </button>
      </aside>

      <main style={{ flex: 1, padding: "24px 32px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 16, borderBottom: "1px solid #e2e8f0", marginBottom: 24 }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Dashboard & Reports</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ background: "#dbeafe", color: "#1d4ed8", padding: "4px 12px", borderRadius: 999, fontSize: 13, fontWeight: 600 }}>
              Role: {role}
            </span>
            <button style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13 }}>
              Alerts ({data?.approvals.total ?? 0})
            </button>
            <button onClick={fetchSummary} style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13, cursor: "pointer" }}>
              Refresh
            </button>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>Dashboard & Reports</h1>
              <span style={{ background: "#e2e8f0", color: "#334155", padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 600 }}>
                Enterprise Hub Overview
              </span>
            </div>
            <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
              Live metrics across Procurement Lifecycle, Employee Master & Accounting
            </p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={fetchSummary} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13, cursor: "pointer" }}>
              Refresh Dashboard
            </button>
            <a href="/workspace" style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #cbd5e1", background: "#fff", fontSize: 13, textDecoration: "none", color: "#0f172a" }}>
              Employee Master
            </a>
            <a href="/workspace" style={{ padding: "8px 14px", borderRadius: 8, background: "#2563eb", color: "#fff", fontSize: 13, fontWeight: 600, textDecoration: "none" }}>
              Open Procurement
            </a>
          </div>
        </div>

        {wakingUp && (
          <div style={{ padding: 12, borderRadius: 8, background: "#fef3c7", color: "#92400e", marginBottom: 16, fontSize: 14 }}>
            Server is waking up, please wait...
          </div>
        )}

        {error && (
          <div style={{ padding: 16, borderRadius: 8, background: "#fee2e2", color: "#991b1b", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>{error}</span>
            <button onClick={fetchSummary} style={{ padding: "6px 12px", borderRadius: 6, border: "none", background: "#991b1b", color: "#fff", cursor: "pointer" }}>
              Retry
            </button>
          </div>
        )}

        {loading && !data ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} style={{ height: 112, borderRadius: 12, background: "#e2e8f0" }} />
            ))}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
            {cards.map((card) => (
              <div key={card.label} style={{ background: "#fff", borderRadius: 12, padding: 18, border: "1px solid #e2e8f0", boxShadow: "0 1px 2px rgba(0,0,0,0.03)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <span style={{ background: card.bg, color: card.color, fontWeight: 700, fontSize: 12, padding: "6px 10px", borderRadius: 8 }}>
                    {card.code}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>{card.label}</span>
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>{card.value}</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>{card.caption}</div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
