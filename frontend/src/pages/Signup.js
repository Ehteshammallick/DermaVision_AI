// ─────────────────────────────────────────────────────────────
//  Signup Page  –  patient or doctor, email and/or phone, Google
// ─────────────────────────────────────────────────────────────
import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import { signup as apiSignup, googleAuth } from "../utils/api";
import { getApiErrorMessage } from "../utils/authErrors";
import "./Auth.css";

const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;

export default function Signup() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    age: "",
    gender: "",
    password: "",
    confirm: "",
    role: "patient",
  });

  useEffect(() => {
    const r = searchParams.get("role") === "doctor" ? "doctor" : "patient";
    setForm((prev) => ({ ...prev, role: r }));
  }, [searchParams]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirm) {
      return setError("Passwords do not match.");
    }
    if (form.password.length < 6) {
      return setError("Password must be at least 6 characters.");
    }
    if (!form.email.trim() && !form.phone.trim()) {
      return setError("Please enter an email or a phone number.");
    }
    if (form.role === "patient") {
      const ageNum = Number(form.age);
      if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
        return setError("Please enter a valid age between 1 and 120.");
      }
      if (!form.gender) {
        return setError("Please select your gender.");
      }
    }

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        password: form.password,
        role: form.role,
      };
      if (form.email.trim()) payload.email = form.email.trim();
      if (form.phone.trim()) payload.phone = form.phone.trim();
      if (form.role === "patient") {
        payload.age = Number(form.age);
        payload.gender = form.gender;
      }

      const { data } = await apiSignup(payload);
      login(data.user, data.token);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Signup failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    setError("");
    setLoading(true);
    try {
      const role = form.role === "doctor" ? "doctor" : "patient";
      const { data } = await googleAuth(credentialResponse.credential, role);
      login(data.user, data.token);
      navigate("/");
    } catch (err) {
      setError(getApiErrorMessage(err, "Google sign-up failed."));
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

        <h1 className="auth-title">
          {form.role === "doctor"
            ? t("auth.createAccountStaff")
            : t("auth.createAccountPatient")}
        </h1>
        <p className="auth-sub">
          {form.role === "doctor"
            ? t("auth.signupSubtitleStaff")
            : t("auth.signupSubtitlePatient")}
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <fieldset className="role-fieldset">
          <legend className="role-legend">{t("auth.iAmA")}</legend>
          <label className="role-option">
            <input
              type="radio"
              name="role"
              value="patient"
              checked={form.role === "patient"}
              onChange={handleChange}
            />
            <span>{t("auth.userPatient")}</span>
          </label>
          <label className="role-option">
            <input
              type="radio"
              name="role"
              value="doctor"
              checked={form.role === "doctor"}
              onChange={handleChange}
            />
            <span>{t("auth.adminStaff")}</span>
          </label>
        </fieldset>

        {googleClientId && (
          <>
            <p className="auth-sub oauth-role-hint">
              With Google, new accounts use the role selected above.
            </p>
            <div className="oauth-google-wrap">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setError("Google sign-up was cancelled or failed.")}
                useOneTap={false}
                text="signup_with"
                shape="rectangular"
                theme="outline"
              />
            </div>
            <div className="oauth-divider">
              <span>or register with password</span>
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field">
            <label htmlFor="name">{t("auth.fullName")}</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Your name"
              value={form.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="email">{t("auth.emailOptional")}</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="phone">{t("auth.phoneOptional")}</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              placeholder="Country code + number, e.g. 919876543210"
              value={form.phone}
              onChange={handleChange}
              autoComplete="tel"
            />
          </div>

          {form.role === "patient" && (
            <>
              <div className="field">
                <label htmlFor="age">{t("auth.age")}</label>
                <input
                  id="age"
                  name="age"
                  type="number"
                  min="1"
                  max="120"
                  placeholder="Your age"
                  value={form.age}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="gender">{t("auth.gender")}</label>
                <select
                  id="gender"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                  required
                >
                  <option value="">{t("auth.selectGender")}</option>
                  <option value="male">{t("auth.male")}</option>
                  <option value="female">{t("auth.female")}</option>
                  <option value="other">{t("auth.other")}</option>
                  <option value="prefer_not_to_say">{t("auth.preferNot")}</option>
                </select>
              </div>
            </>
          )}

          <div className="field">
            <label htmlFor="password">{t("auth.password")}</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Min. 6 characters"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="confirm">{t("auth.confirmPassword")}</label>
            <input
              id="confirm"
              name="confirm"
              type="password"
              placeholder="Repeat password"
              value={form.confirm}
              onChange={handleChange}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-btn"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" /> Creating account…
              </>
            ) : (
              t("auth.createAccount")
            )}
          </button>
        </form>

        <p className="auth-footer">
          {t("auth.alreadyAccount")} <Link to="/login">{t("nav.login")}</Link>
          {" · "}
          <Link to="/">{t("nav.home")}</Link>
        </p>
      </div>
    </div>
  );
}
