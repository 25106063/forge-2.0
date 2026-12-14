
"use client";

import { useState } from "react";
import { apiRequest } from "../lib/api-client";

export default function RegisterForm() {
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: ""
  });

  const [message, setMessage] = useState("");

  async function handleRegister(e) {
    e.preventDefault();

    try {
      const data = await apiRequest("/api/auth/register/", {
        method: "POST",
        body: JSON.stringify(form),
        onWakingUp: () => setMessage("Server is waking up, retrying..."),
      });

      setMessage(
        response.ok
          ? "Registration successful!"
          : JSON.stringify(data)
      );
    } catch {
      setMessage("Server connection failed.");
    }
  }

  return (
    <form onSubmit={handleRegister}>
      <h2>Create FORGE Account</h2>

      <input
        placeholder="Username"
        value={form.username}
        onChange={(e) =>
          setForm({ ...form, username: e.target.value })
        }
        required
      />

      <input
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={(e) =>
          setForm({ ...form, email: e.target.value })
        }
        required
      />

      <input
        type="password"
        placeholder="Password"
        value={form.password}
        onChange={(e) =>
          setForm({ ...form, password: e.target.value })
        }
        required
      />

      <button type="submit">Register</button>
      <p>{message}</p>
    </form>
  );
}
