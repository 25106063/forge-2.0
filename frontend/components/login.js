
"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api-client";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const token =
      window.localStorage.getItem("access_token") || window.localStorage.getItem("token");
    if (token) {
      window.location.replace("/workspace");
    }
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage("");

    try {
      const data = await apiRequest("/api/auth/token/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
        onWakingUp: () => setMessage("Server is waking up, retrying..."),
      });

      if (!data?.access || !data?.refresh) {
        throw new Error(
          "The server returned an invalid sign-in response. Contact your administrator."
        );
      }

      window.localStorage.setItem("access_token", data.access);
      window.localStorage.setItem("refresh_token", data.refresh);
      window.location.href = "/workspace";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <main className="login-shell">
      <form onSubmit={handleLogin} className="login-panel">
        <div className="login-brand"><span>F</span> FORGE</div>
        <p className="login-eyebrow">PROCUREMENT WORKSPACE</p>
        <h1>Welcome back</h1>
        <p className="login-description">Sign in with your username and password to continue.</p>

        <label htmlFor="login-username">Username</label>
        <input
          id="login-username"
          type="text"
          autoComplete="username"
          placeholder="Enter your username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <label htmlFor="login-password">Password</label>
        <div className="login-password-field">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <button type="submit" className="login-submit" disabled={submitting}>
          {submitting ? "Signing in..." : "Sign in"}
        </button>

        {message && (
          <p className="login-message" role="alert">
            {message}
          </p>
        )}
        <p className="login-help">Need an account? Contact your administrator.</p>
        <a className="login-setup-link" href="/setup-admin">
          First-time administrator setup
        </a>
      </form>
    </main>
  );
}
