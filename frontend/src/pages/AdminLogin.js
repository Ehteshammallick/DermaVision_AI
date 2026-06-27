// ─────────────────────────────────────────────────────────────
//  Admin sign-in  –  uses /api/auth/admin-login + ADMIN_* in server .env
// ─────────────────────────────────────────────────────────────
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { adminLogin as apiAdminLogin } from "../utils/api";
import { getApiErrorMessage } from "../utils/authErrors";
import "./Auth.css";

export default function AdminLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await apiAdminLogin(form.email, form.password);
      login(data.user, data.token);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Staff login failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-bg">
      <div className="blob blob-1" />
      <div className="blob blob-2" />

      <div className="auth-card fade-up">
        <div className="auth-logo">
          <span className="logo-icon">⬡</span>
          <span className="logo-text">DermaVision AI</span>
        </div>

        <h1 className="auth-title">Staff sign in</h1>
        <p className="auth-sub">
          For bootstrap / demo staff accounts: use <code className="auth-code">ADMIN_EMAIL</code> and{" "}
          <code className="auth-code">ADMIN_PASSWORD</code> from the server <code className="auth-code">.env</code>.
          Doctors can also sign up as &quot;Doctor / analyst&quot; on the regular sign-up page or use Google.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field">
            <label htmlFor="email">Staff email (from .env)</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="admin@example.com"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="username"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="From ADMIN_PASSWORD"
              value={form.password}
              onChange={handleChange}
              required
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-btn"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" /> Signing in…
              </>
            ) : (
              "Sign in as staff"
            )}
          </button>
        </form>

        <p className="auth-footer">
          <Link to="/login">Back to login</Link>
          {" · "}
          <Link to="/">Home</Link>
        </p>
      </div>
    </div>
  );
}
