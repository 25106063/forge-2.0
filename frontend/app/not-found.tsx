import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0b0f0c",
        color: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "system-ui, sans-serif",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: "0.12em",
          color: "#a3e635",
          marginBottom: 12,
        }}
      >
        FORGE // 404
      </div>
      <h1 style={{ fontSize: 32, fontWeight: 700, margin: "0 0 8px" }}>
        Page not found
      </h1>
      <p style={{ color: "#94a3b8", maxWidth: 420, margin: "0 0 24px", fontSize: 15 }}>
        The route you requested does not exist or has been moved.
      </p>
      <div style={{ display: "flex", gap: 12 }}>
        <Link
          href="/dashboard"
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            background: "#a3e635",
            color: "#0b0f0c",
            fontWeight: 700,
            textDecoration: "none",
            fontSize: 14,
          }}
        >
          Back to dashboard
        </Link>
        <Link
          href="/"
          style={{
            padding: "10px 18px",
            borderRadius: 8,
            border: "1px solid #334155",
            color: "#f8fafc",
            textDecoration: "none",
            fontSize: 14,
          }}
        >
          Go to login
        </Link>
      </div>
    </div>
  );
}
