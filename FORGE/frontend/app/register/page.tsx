"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authRequest } from "../lib/auth";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    try {
      await authRequest("register", {
        method: "POST",
        body: {
          username: formData.get("username"),
          email: formData.get("email"),
          password: formData.get("password"),
        },
      });
      router.replace("/login?registered=1");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create account.");
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-orb auth-orb-one" aria-hidden="true" />
      <div className="auth-orb auth-orb-two" aria-hidden="true" />
      <header className="auth-header">
        <Link className="brand" href="/" aria-label="Forge home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FORGE<span className="brand-reg">®</span></span>
        </Link>
        <Link className="auth-home-link" href="/">Back to home</Link>
      </header>
      <section className="auth-card" aria-labelledby="register-title">
        <span className="auth-eyebrow"><i /> MEMBER REGISTRATION</span>
        <h1 id="register-title">Create your <span className="gradient-type">account.</span></h1>
        <p className="auth-intro">Create an account, then send each login request to the HOD for approval.</p>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" required disabled={busy} />
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required disabled={busy} />
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required disabled={busy} />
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
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="auth-switch">Already registered? <Link href="/login">Log in</Link></p>
      </section>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} FORGE DIGITAL STUDIO</span><Link href="/login">Member access</Link></footer>
    </main>
  );
}
