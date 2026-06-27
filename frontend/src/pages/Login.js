// ─────────────────────────────────────────────────────────────
//  Login Page  –  email or phone + password, Google
// ─────────────────────────────────────────────────────────────
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { login as apiLogin, googleAuth } from "../utils/api";
import { getApiErrorMessage } from "../utils/authErrors";
import "./Auth.css";

const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await apiLogin(form.identifier, form.password);
      login(data.user, data.token);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Login failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError("");
    setLoading(true);
    try {
      const { data } = await googleAuth(credentialResponse.credential);
      login(data.user, data.token);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Google sign-in failed."));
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

        <h1 className="auth-title">{t("auth.loginTitle")}</h1>
        <p className="auth-sub">{t("auth.loginSubtitle")}</p>

        {error && <div className="alert alert-error">{error}</div>}

        {googleClientId && (
          <>
            <div className="oauth-google-wrap">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError("Google sign-in was cancelled or failed.")}
                useOneTap={false}
                text="continue_with"
                shape="rectangular"
                theme="outline"
              />
            </div>
            <div className="oauth-divider">
              <span>or</span>
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field">
            <label htmlFor="identifier">{t("auth.emailOrPhone")}</label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              placeholder="you@example.com or 9876543210"
              value={form.identifier}
              onChange={handleChange}
              required
              autoComplete="username"
            />
          </div>

          <div className="field">
            <label htmlFor="password">{t("auth.password")}</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="••••••••"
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
              t("auth.signin")
            )}
          </button>
        </form>

        <div className="login-alt-actions">
          <p className="login-alt-title">{t("auth.newHere")}</p>
          <Link to="/signup" className="login-alt-link">
            {t("auth.signup")}
          </Link>
        </div>

        <p className="auth-footer">
          <Link to="/">{t("auth.backHome")}</Link>
        </p>
      </div>
    </div>
  );
}
