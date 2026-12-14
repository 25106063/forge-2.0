
"use client";

import { useState } from "react";
import { apiRequest } from "../lib/api-client";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setMessage("Logging in...");

    try {
      const data = await apiRequest("/api/auth/token/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
        onWakingUp: () => setMessage("Server is waking up, retrying..."),
      });

      if (data?.access) {
        window.localStorage.setItem("access_token", data.access);
        window.location.href = "/dashboard";
        return;
      }

      localStorage.setItem("access", data.access);
      localStorage.setItem("refresh", data.refresh);

      setMessage("Login successful!");
    } catch (error) {
      setMessage("Unable to connect to server.");
    }
  }

  return (
    <div className="login-container">
      <form onSubmit={handleLogin} className="login-box">
        <h1>FORGE</h1>
        <p>Welcome back. Sign in to continue.</p>

        <label>Username</label>
        <input
          type="text"
          placeholder="Enter username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <label>Password</label>
        <div className="password-field">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <button type="submit" className="login-button">
          Login
        </button>

        <p>{message}</p>
      </form>
    </div>
  );
}
