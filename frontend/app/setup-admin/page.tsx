"use client";

import { FormEvent, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api-client";

interface BootstrapStatus {
  enabled: boolean;
}

export default function SetupAdminPage() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [created, setCreated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<BootstrapStatus>("/api/auth/bootstrap-admin/", { method: "GET" })
      .then((status) => setEnabled(status.enabled))
      .catch((error: unknown) => {
        setEnabled(false);
        setMessage(error instanceof Error ? error.message : "Could not check setup status.");
      });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (password !== confirmation) {
      setCreated(false);
      setMessage("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    setCreated(false);
    setMessage("");
    try {
      await apiRequest("/api/auth/bootstrap-admin/", {
        method: "POST",
        headers: { "X-Admin-Setup-Token": setupToken },
        body: JSON.stringify({ username, email, password }),
      });
      setEnabled(false);
      setSetupToken("");
      setPassword("");
      setConfirmation("");
      setCreated(true);
      setMessage(
        "Administrator created. Remove INITIAL_ADMIN_SETUP_TOKEN from Render Environment, then sign in."
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the administrator.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <form className="login-panel" onSubmit={handleSubmit}>
        <div className="login-brand"><span>F</span> FORGE</div>
        <p className="login-eyebrow">FIRST-TIME SETUP</p>
        <h1>Create the first admin</h1>
        <p className="login-description">
          This one-time setup is available only while the backend setup secret is configured and no
          administrator exists.
        </p>

        {enabled === false ? (
          <p
            className={`login-message ${created ? "login-success" : ""}`}
            role={created ? "status" : "alert"}
          >
            {message ||
              "Setup is disabled. Configure INITIAL_ADMIN_SETUP_TOKEN in the Render backend environment, or sign in with an existing admin account."}
          </p>
        ) : (
          <>
            <label htmlFor="setup-username">Username</label>
            <input
              id="setup-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />

            <label htmlFor="setup-email">Email (optional)</label>
            <input
              id="setup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <label htmlFor="setup-token">One-time setup secret</label>
            <input
              id="setup-token"
              type="password"
              autoComplete="off"
              value={setupToken}
              onChange={(event) => setSetupToken(event.target.value)}
              required
            />

            <label htmlFor="setup-password">Admin password</label>
            <input
              id="setup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <label htmlFor="setup-confirmation">Confirm password</label>
            <input
              id="setup-confirmation"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
            />

            <button type="submit" className="login-submit" disabled={submitting || enabled === null}>
              {submitting ? "Creating admin..." : "Create admin"}
            </button>
          </>
        )}

        {message && enabled !== false && (
          <p className="login-message" role="alert">
            {message}
          </p>
        )}
        <a className="login-setup-link" href="/">Back to sign in</a>
      </form>
    </main>
  );
}
