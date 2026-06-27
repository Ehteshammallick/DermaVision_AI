// ─────────────────────────────────────────────────────────────
//  Single top navigation: brand + Login (guest) or user + Sign out
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import "./NavBar.css";

const languageOptions = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi" },
  { code: "ur", label: "Urdu" },
  { code: "ta", label: "Tamil" },
  { code: "kn", label: "Kannada" },
  { code: "bn", label: "Bengali" },
  { code: "fr", label: "French" },
  { code: "es", label: "Spanish" },
  { code: "de", label: "German" },
  { code: "ar", label: "Arabic" },
  { code: "pt", label: "Portuguese" },
];

export default function NavBar() {
  const { user, logout, loading } = useAuth();
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const onAuthPage = pathname === "/login" || pathname === "/signup" || pathname === "/admin";
  const [theme, setTheme] = useState("light");
  const userInitial = user?.name?.trim()?.[0]?.toUpperCase() || "U";
  const userRole = user?.role ? t(`nav.role.${user.role}`, { defaultValue: user.role }) : "";

  useEffect(() => {
    const storedTheme = localStorage.getItem("dv-theme");
    const initialTheme = storedTheme === "dark" ? "dark" : "light";
    setTheme(initialTheme);
    document.documentElement.setAttribute("data-theme", initialTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("dv-theme", nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  };

  return (
    <header className="nav-bar">
      <Link to="/" className="nav-bar-brand">
        <span className="nav-bar-logo">◉</span>
        <span className="nav-bar-title">DermaVision AI</span>
      </Link>

      <nav className="nav-center-links" aria-label="Primary navigation">
        <NavLink to="/" end className={({ isActive }) => `center-link ${isActive ? "active" : ""}`}>
          {t("nav.home")}
        </NavLink>
        <a href="#analyze" className="center-link">{t("nav.analyze", { defaultValue: "Analyze" })}</a>
        {user ? (
          <a href="#history" className="center-link">{t("nav.history", { defaultValue: "History" })}</a>
        ) : null}
      </nav>

      <nav className="nav-bar-actions" aria-label="Main">
        <label className="nav-language-wrap" title={t("nav.language")}>
          <select
            className="nav-language-select"
            value={i18n.resolvedLanguage || "en"}
            onChange={(e) => i18n.changeLanguage(e.target.value)}
          >
            {languageOptions.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="theme-toggle"
          title={theme === "dark" ? t("nav.switchLight", { defaultValue: "Switch to light mode" }) : t("nav.switchDark", { defaultValue: "Switch to dark mode" })}
          aria-label={theme === "dark" ? t("nav.switchLight", { defaultValue: "Switch to light mode" }) : t("nav.switchDark", { defaultValue: "Switch to dark mode" })}
          onClick={toggleTheme}
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>

        {loading ? null : user ? (
          <>
            <div className="nav-user" title={user?.email || user?.phone || user?.name}>
              <span className="nav-user-avatar">{userInitial}</span>
              <span className="nav-user-meta">
                <strong>{user?.name || t("nav.account", { defaultValue: "Account" })}</strong>
                {userRole ? <small>{userRole}</small> : null}
              </span>
            </div>
            <button type="button" className="nav-bar-btn nav-bar-btn-ghost" onClick={logout}>{t("nav.signOut")}</button>
          </>
        ) : onAuthPage ? (
          <Link to="/" className="nav-bar-btn nav-bar-btn-ghost">
            {t("nav.home")}
          </Link>
        ) : (
          <Link to="/login" className="nav-bar-btn nav-bar-btn-primary">
            {t("nav.login")}
          </Link>
        )}
      </nav>
    </header>
  );
}
