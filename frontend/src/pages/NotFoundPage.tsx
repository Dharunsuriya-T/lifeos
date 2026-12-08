import { Link } from "react-router-dom";
import { useSeo } from "../hooks/useSeo";

export default function NotFoundPage() {
  useSeo({
    title: "Page Not Found",
    description: "The page you are looking for does not exist in Crow.",
  });

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        textAlign: "center",
        backgroundColor: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: "460px",
          width: "100%",
          padding: "40px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
        }}
      >
        <span style={{ fontSize: "56px" }}>🔍</span>
        <h1 style={{ fontSize: "28px", margin: 0, fontWeight: "800" }}>404 — Page Not Found</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "14px", margin: 0, lineHeight: "1.5" }}>
          We couldn't find the route you're looking for. It might have moved or the URL might be mistyped.
        </p>
        <Link to="/dashboard" className="btn btn-primary" style={{ marginTop: "12px", textDecoration: "none" }}>
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
