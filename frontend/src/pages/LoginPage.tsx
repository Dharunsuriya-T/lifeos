import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, Link } from "react-router-dom";
import { login, googleLogin } from "../api/authApi";
import api from "../api/axios";
import type { LoginFormData } from "../types/auth";
import { saveTokens } from "../utils/auth";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { useSeo } from "../hooks/useSeo";
import axios from "axios";

function LoginPage() {
  useSeo({ title: "Sign In", description: "Sign in to your Crow personal growth dashboard." });
  const navigate = useNavigate();
  const [errorVal, setErrorVal] = useState<string | null>(null);
  const [isVerifyingGoogle, setIsVerifyingGoogle] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>();

  const [coldStartElapsed, setColdStartElapsed] = useState(false);
  const showColdStartNotice = coldStartElapsed && (isSubmitting || isVerifyingGoogle);

  // 1. Server pre-warming on mount
  useEffect(() => {
    api.get("/health").catch(() => {});
  }, []);

  // 2. Cold-start feedback timer
  useEffect(() => {
    if (!isSubmitting && !isVerifyingGoogle) {
      return;
    }
    const timer = setTimeout(() => {
      setColdStartElapsed(true);
    }, 3000);
    return () => {
      clearTimeout(timer);
      setColdStartElapsed(false);
    };
  }, [isSubmitting, isVerifyingGoogle]);

  const onSubmit = async (data: LoginFormData) => {
    setErrorVal(null);
    try {
      const response = await login(data);
      saveTokens(response.accessToken, response.refreshToken);
      navigate("/");
    } catch (error: unknown) {
      let message = "Invalid email or password. Please try again.";
      if (axios.isAxiosError(error) && error.response?.data?.message) {
        message = error.response.data.message;
      }
      setErrorVal(message);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    setErrorVal(null);
    if (!credentialResponse?.credential) {
      setErrorVal("Google did not return a valid credential. Please try again.");
      return;
    }

    setIsVerifyingGoogle(true);
    try {
      const response = await googleLogin(credentialResponse.credential);
      if (!response?.accessToken || !response?.refreshToken) {
        setErrorVal("Authentication response was incomplete. Please try again.");
        return;
      }
      saveTokens(response.accessToken, response.refreshToken);
      navigate("/");
    } catch (error: unknown) {
      let message = "Google authentication failed on the server. Please try again.";
      if (axios.isAxiosError(error)) {
        if (error.response?.data?.message) {
          message = error.response.data.message;
        } else if (error.request) {
          message = "Cannot reach the authentication server. Please check your connection and try again.";
        }
      }
      setErrorVal(message);
    } finally {
      setIsVerifyingGoogle(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
          <img src="/logo.png" alt="Crow Logo" style={{ width: "64px", height: "64px", borderRadius: "12px" }} />
          <h1 className="auth-title" style={{ margin: 0 }}>Crow</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "14px", margin: 0, textAlign: "center", fontWeight: "500" }}>
            Where life's chaos becomes clarity.
          </p>
        </div>

        {errorVal && (
          <div role="alert" style={{
            padding: "10px 14px",
            backgroundColor: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--border-radius-sm)",
            color: "#f87171",
            fontSize: "12px",
            fontWeight: "500",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorVal}</span>
          </div>
        )}

        {showColdStartNotice && (
          <div style={{
            padding: "10px 14px",
            backgroundColor: "rgba(245, 158, 11, 0.08)",
            border: "1px solid rgba(245, 158, 11, 0.2)",
            borderRadius: "var(--border-radius-sm)",
            color: "#fbbf24",
            fontSize: "12px",
            fontWeight: "500",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            lineHeight: "1.4"
          }}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span>Connecting... The server is waking up from cold-start sleep. This can take up to 50 seconds. Please keep this screen open.</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted)" }}>Email Address</label>
            <input
              type="email"
              className="input auth-input"
              placeholder="you@example.com"
              {...register("email", { required: true })}
            />
            {errors.email && (
              <span style={{ color: "var(--danger)", fontSize: "11px" }}>Email is required</span>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontSize: "12px", fontWeight: "600", color: "var(--text-muted)" }}>Password</label>
            <input
              type="password"
              className="input auth-input"
              placeholder="••••••••"
              {...register("password", { required: true })}
            />
            {errors.password && (
              <span style={{ color: "var(--danger)", fontSize: "11px" }}>Password is required</span>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting || isVerifyingGoogle}
            style={{
              padding: "12px",
              fontSize: "14px",
              fontWeight: "600",
              border: "none",
              marginTop: "8px",
            }}
          >
            {isSubmitting ? "Signing In..." : isVerifyingGoogle ? "Verifying..." : "Sign In"}
          </button>
        </form>

        <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "8px 0" }}>
          <div style={{ flexGrow: 1, height: "1px", backgroundColor: "rgba(255, 255, 255, 0.08)" }}></div>
          <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase" }}>Or Continue With</span>
          <div style={{ flexGrow: 1, height: "1px", backgroundColor: "rgba(255, 255, 255, 0.08)" }}></div>
        </div>

        <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
          <GoogleLogin
            onSuccess={handleGoogleSuccess}
            onError={() => setErrorVal("Google login failed. Origin might not be whitelisted or browser blocked.")}
          />
        </div>

        <div style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "16px", textAlign: "center" }}>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            Don't have an account?{" "}
            <Link to="/register" style={{ color: "#a78bfa", fontWeight: "600", textDecoration: "underline" }}>
              Register
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
