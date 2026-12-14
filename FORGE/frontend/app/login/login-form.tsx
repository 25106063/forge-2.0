"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authRequest, AuthUser, getPostLoginPath } from "../lib/auth";

type LoginResponse = {
  user?: AuthUser;
  request_id?: string;
  status?: string;
};

type LoginFormProps = {
  registered: boolean;
};

export default function LoginForm({ registered }: LoginFormProps) {
  const router = useRouter();
  const [requestId, setRequestId] = useState("");
  const [message, setMessage] = useState(
    registered ? "Account created. Log in to request HOD approval." : "",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!requestId) return;
    let active = true;
    let checking = false;
    const checkApproval = async () => {
      if (checking) return;
      checking = true;
      try {
        const result = await authRequest<LoginResponse>(`login-requests/${requestId}`);
        if (!active) return;
        if (result.status === "rejected") {
          setError("Your login request was declined by the HOD. Please contact your department.");
          setRequestId("");
          setBusy(false);
        } else if (result.user) {
          router.replace(getPostLoginPath(result.user));
        }
      } catch (requestError) {
        if (!active) return;
        setError(requestError instanceof Error ? requestError.message : "Could not check approval status.");
        setRequestId("");
        setBusy(false);
      } finally {
        checking = false;
      }
    };

    void checkApproval();
    const interval = window.setInterval(checkApproval, 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [requestId, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await authRequest<LoginResponse>("login", {
        method: "POST",
        body: {
          username: formData.get("username"),
          password: formData.get("password"),
        },
      });
      if (result.user) {
        router.replace(getPostLoginPath(result.user));
        return;
      }
      if (result.request_id) {
        setRequestId(result.request_id);
        setMessage("Login request sent. Waiting for HOD approval...");
        return;
      }
      throw new Error("The server returned an unexpected login response.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to log in.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />
      <header className="auth-header">
        <Link className="brand" href="/home" aria-label="Forge home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FORGE<span className="brand-reg">®</span></span>
        </Link>
        <Link className="auth-home-link" href="/home">Back to home</Link>
      </header>
      <section className="auth-card" aria-labelledby="login-title">
        <span className="auth-eyebrow"><i /> SECURE MEMBER ACCESS</span>
        <h1 id="login-title">Welcome <span className="gradient-type">back.</span></h1>
        <p className="auth-intro">Sign in to send your login request to the HOD for approval.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" required disabled={busy} />
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required disabled={busy} />
            <button
              className="password-toggle"
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((visible) => !visible)}
              disabled={busy}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
          {message && <p className="auth-feedback" role="status">{message}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>
            {busy ? "Waiting for approval…" : "Log in"}
          </button>
        </form>
        <p className="auth-footnote">Each login is reviewed by your HOD before access is granted.</p>
        <p className="auth-switch">New here? <Link href="/register">Create an account</Link></p>
      </section>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} FORGE DIGITAL STUDIO</span><Link href="/login">Member access</Link></footer>
    </main>
  );
}
