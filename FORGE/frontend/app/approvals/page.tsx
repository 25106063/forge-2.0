"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { API_ORIGIN, AuthRequestError, authRequest } from "../lib/auth";

type LoginApproval = {
  id: string;
  username: string;
  email: string;
  created_at: string;
};

function fetchApprovals() {
  return authRequest<LoginApproval[]>("approvals");
}

export default function ApprovalsPage() {
  const router = useRouter();
  const [items, setItems] = useState<LoginApproval[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadApprovals = useCallback(async () => {
    try {
      const approvals = await fetchApprovals();
      setItems(approvals);
      setError("");
    } catch (loadError) {
      if (loadError instanceof AuthRequestError && loadError.status === 401) {
        router.replace("/login");
        return;
      }
      setError(loadError instanceof Error ? loadError.message : "Could not load login requests.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    void fetchApprovals()
      .then((approvals) => {
        if (!active) return;
        setItems(approvals);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) {
          if (loadError instanceof AuthRequestError && loadError.status === 401) {
            router.replace("/login");
            return;
          }
          setError(loadError instanceof Error ? loadError.message : "Could not load login requests.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function decide(id: string, decision: "approve" | "reject") {
    setError("");
    try {
      await authRequest(`approvals/${id}`, { method: "POST", body: { decision } });
      await loadApprovals();
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not update this request.");
    }
  }

  async function logout() {
    try {
      await authRequest("logout", { method: "POST" });
    } catch (logoutError) {
      window.alert(logoutError instanceof Error ? logoutError.message : "Could not revoke the server token.");
    } finally {
      router.replace("/login");
    }
  }

  return (
    <main className="auth-page approvals-page">
      <header className="auth-header">
        <Link className="brand" href="/home" aria-label="Forge home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FORGE<span className="brand-reg">®</span></span>
        </Link>
        <button className="auth-home-link auth-logout" type="button" onClick={logout}>Log out</button>
      </header>
      <section className="approvals-content" aria-labelledby="approvals-title">
        <span className="auth-eyebrow"><i /> HOD / ADMIN REVIEW</span>
        <h1 id="approvals-title">Login <span className="gradient-type">requests.</span></h1>
        <p className="auth-intro">Review each login attempt and approve or reject access.</p>
        <div className="approval-toolbar">
          <span>{items.length} pending {items.length === 1 ? "request" : "requests"}</span>
          <button className="button button-quiet" type="button" onClick={() => void loadApprovals()}>Refresh</button>
        </div>
        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
        {loading ? <p className="auth-intro">Loading requests…</p> : items.length === 0 ? (
          <div className="approval-empty">No pending login requests.</div>
        ) : (
          <div className="approval-list">
            {items.map((item) => (
              <article className="approval-item" key={item.id}>
                <div className="approval-identity">
                  <strong>{item.username}</strong>
                  <span>{item.email}</span>
                  <small>Requested {new Date(item.created_at).toLocaleString()}</small>
                </div>
                <div className="approval-actions">
                  <button className="button button-primary" type="button" onClick={() => void decide(item.id, "approve")}>Approve</button>
                  <button className="button button-quiet" type="button" onClick={() => void decide(item.id, "reject")}>Reject</button>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="approval-admin-hint">Need to assign an HOD or manage accounts? Use the Django admin at <a href={`${API_ORIGIN}/admin/`}>{API_ORIGIN}/admin/</a>.</p>
      </section>
    </main>
  );
}
