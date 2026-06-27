// ─────────────────────────────────────────────────────────────
//  Dashboard Page
// ─────────────────────────────────────────────────────────────
import React, { useState, useRef, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../context/AuthContext";
import {
  predict as apiPredict,
  getHistory,
  deletePrediction,
  downloadReportPdf,
  updateDoctorNotes,
  getNotifications,
  markNotificationRead,
} from "../utils/api";
import { getApiErrorMessage } from "../utils/authErrors";
import "./Dashboard.css";

// ── Helper: risk colour ───────────────────────────────────────
const riskColor = (cls = "") => {
  const l = cls.toLowerCase();
  if (l.includes("malignant"))  return "var(--danger)";
  if (l.includes("benign"))     return "var(--success)";
  return "var(--accent)";
};

// ── ConfidenceBar ─────────────────────────────────────────────
const ConfidenceBar = ({ label, value, isTop }) => (
  <div className="conf-row">
    <span className="conf-label">{label}</span>
    <div className="conf-track">
      <div
        className="conf-fill"
        style={{ width: `${value}%`, background: isTop ? riskColor(label) : "var(--border)" }}
      />
    </div>
    <span className="conf-pct">{value}%</span>
  </div>
);

// ── HistoryItem ───────────────────────────────────────────────
const HistoryItem = ({ item, onDelete, onDownloadReport, onUpdateNotes, canReview, t }) => {
  const date = new Date(item.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
  const time = new Date(item.createdAt).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="history-item">
      <div className="history-img-wrap">
        <img
          src={item.imagePath}
          alt="skin"
          className="history-img"
          onError={(e) => { e.target.style.display = "none"; }}
        />
      </div>
      <div className="history-info">
        <span
          className="history-class"
          style={{ color: riskColor(item.predictedClass) }}
        >
          {item.predictedClass}
        </span>
        <span className="history-conf">{item.confidence}% {t("dashboard.confidence", { defaultValue: "confidence" })}</span>
        <span className="history-date">{date} · {time}</span>
      </div>
      <button
        className="history-del"
        onClick={() => onDelete(item._id)}
        title={t("dashboard.deleteRecord", { defaultValue: "Delete record" })}
      >
        ✕
      </button>
      <button
        className="history-report-btn"
        onClick={() => onDownloadReport(item._id)}
        title={t("dashboard.downloadPdf", { defaultValue: "Download PDF report" })}
      >
        PDF
      </button>
      {canReview && (
        <button
          className="history-note-btn"
          onClick={() => onUpdateNotes(item)}
          title={t("dashboard.addDoctorNotes", { defaultValue: "Add doctor notes" })}
        >
          {t("dashboard.notes", { defaultValue: "Notes" })}
        </button>
      )}
    </div>
  );
};

// ── Dashboard ─────────────────────────────────────────────────
export default function Dashboard() {
  const { user, isDoctor } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  // upload / predict state
  const [file,        setFile]        = useState(null);
  const [preview,     setPreview]     = useState(null);
  const [dragging,    setDragging]    = useState(false);
  const [analyzing,   setAnalyzing]   = useState(false);
  const [result,      setResult]      = useState(null);
  const [uploadError, setUploadError] = useState("");

  // history state
  const [history,     setHistory]     = useState([]);
  const [histLoading, setHistLoading] = useState(true);
  const [histError,   setHistError]   = useState("");
  const [notifications, setNotifications] = useState([]);

  const fileInputRef = useRef(null);

  // Fetch history on mount
  const fetchHistory = useCallback(async () => {
    setHistLoading(true);
    setHistError("");
    try {
      const { data } = await getHistory();
      setHistory(data.predictions || []);
    } catch {
      setHistError(t("dashboard.historyLoadError", { defaultValue: "Could not load history." }));
    } finally {
      setHistLoading(false);
    }
  }, [t]);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await getNotifications();
      setNotifications(data.notifications || []);
    } catch {
      setNotifications([]);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setHistLoading(false);
      setHistory([]);
      setHistError("");
      return;
    }
    fetchHistory();
    fetchNotifications();
  }, [user, fetchHistory, fetchNotifications]);

  // ── File handling ─────────────────────────────────────────
  const handleFile = (f) => {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f);
    setResult(null);
    setUploadError("");
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  // ── Analyze ───────────────────────────────────────────────
  const handleAnalyze = async () => {
    if (!file) return;
    if (!user) {
      setUploadError(t("dashboard.loginFirstResult", { defaultValue: "Please login first to see result." }));
      window.alert(t("dashboard.loginFirstResult", { defaultValue: "Please login first to see result." }));
      navigate("/login");
      return;
    }
    setAnalyzing(true);
    setResult(null);
    setUploadError("");

    try {
      const { data } = await apiPredict(file);
      setResult(data.prediction);
      fetchHistory(); // refresh history after new result
    } catch (err) {
      setUploadError(
        getApiErrorMessage(
          err,
          t("dashboard.analysisFailed", { defaultValue: "Analysis failed. Make sure the Python ML server is running." })
        )
      );
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Delete history item ───────────────────────────────────
  const handleDelete = async (id) => {
    try {
      await deletePrediction(id);
      setHistory((prev) => prev.filter((h) => h._id !== id));
    } catch {
      alert(t("dashboard.deleteFailed", { defaultValue: "Could not delete record." }));
    }
  };

  // ── Reset upload area ─────────────────────────────────────
  const handleReset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadReport = async (id) => {
    try {
      const blob = await downloadReportPdf(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dermavision-report-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      alert(t("dashboard.downloadFailed", { defaultValue: "Could not download PDF report." }));
    }
  };

  const handleUpdateNotes = async (item) => {
    const next = window.prompt(t("dashboard.enterDoctorNotes", { defaultValue: "Enter doctor notes" }), item.doctorNotes || "");
    if (next === null) return;
    try {
      await updateDoctorNotes(item._id, next);
      fetchHistory();
    } catch {
      alert(t("dashboard.notesFailed", { defaultValue: "Could not update notes." }));
    }
  };

  const handleMarkNotificationRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
    } catch {
      alert(t("dashboard.markReadFailed", { defaultValue: "Could not mark notification as read." }));
    }
  };

  return (
    <main className="dash-main">
      <section className="hero-banner fade-up">
        <div className="hero-badge">{t("dashboard.heroBadge", { defaultValue: "AI-POWERED DERMATOLOGY" })}</div>
        <h1 className="hero-title">{t("dashboard.heroTitle", { defaultValue: "DermaVision AI Skin Analysis" })}</h1>
        <p className="hero-subtitle">
          {t("dashboard.heroSubtitle", { defaultValue: "AI-powered skin analysis for early detection. Upload a photo, get instant insights from the comfort of your home." })}
        </p>
        <div className="hero-actions">
          <a href="#analyze" className="btn hero-btn-primary">{t("dashboard.startAnalysis", { defaultValue: "Start Analysis" })}</a>
          {user ? (
            <a href="#history" className="btn hero-btn-secondary">{t("dashboard.viewHistory", { defaultValue: "View History" })}</a>
          ) : null}
        </div>
      </section>

      <section className="feature-grid fade-up" style={{ animationDelay: "0.05s" }}>
        <article className="feature-card">
          <div className="feature-icon">🔬</div>
          <h3>{t("dashboard.feature1Title", { defaultValue: "Deep Learning Analysis" })}</h3>
          <p>{t("dashboard.feature1Desc", { defaultValue: "Powered by state-of-the-art CNN models trained on thousands of dermatology images." })}</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">⚡</div>
          <h3>{t("dashboard.feature2Title", { defaultValue: "Instant Results" })}</h3>
          <p>{t("dashboard.feature2Desc", { defaultValue: "Get accurate skin condition predictions within seconds of uploading your image." })}</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">🔒</div>
          <h3>{t("dashboard.feature3Title", { defaultValue: "Private & Secure" })}</h3>
          <p>{t("dashboard.feature3Desc", { defaultValue: "Your images are encrypted and never stored beyond the analysis session." })}</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">📋</div>
          <h3>{t("dashboard.feature4Title", { defaultValue: "Detailed Reports" })}</h3>
          <p>{t("dashboard.feature4Desc", { defaultValue: "Receive comprehensive reports with confidence scores and actionable advice." })}</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">🩺</div>
          <h3>{t("dashboard.feature5Title", { defaultValue: "Doctor Recommended" })}</h3>
          <p>{t("dashboard.feature5Desc", { defaultValue: "Results include specialist referral guidance based on severity levels." })}</p>
        </article>
        <article className="feature-card">
          <div className="feature-icon">📱</div>
          <h3>{t("dashboard.feature6Title", { defaultValue: "Works Everywhere" })}</h3>
          <p>{t("dashboard.feature6Desc", { defaultValue: "Fully responsive analysis experience from any device, anytime." })}</p>
        </article>
      </section>

      <header className="dash-header" id="analyze">
        <div>
          <h2 className="dash-title">{t("dashboard.title")}</h2>
          <p className="dash-sub">{t("dashboard.subtitle")}</p>
        </div>
        <div className="header-badge">
          <span className="badge-dot" /> {t("dashboard.modelBadge", { defaultValue: "Swin-T · 8× TTA" })}
        </div>
      </header>

        {user && (
          <section className="card role-dashboard-card fade-up">
            <h2 className="section-title" style={{ marginBottom: 8 }}>
              {isDoctor ? t("dashboard.doctorPanel") : t("dashboard.patientPanel")}
            </h2>
            <p className="role-dashboard-hint">
              {isDoctor ? t("dashboard.doctorHint") : t("dashboard.patientHint")}
            </p>
            <div className="role-dashboard-actions">
              {isDoctor ? (
                <>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.reviewCases", { defaultValue: "Review Pending Cases" })}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.addClinicalNotes", { defaultValue: "Add Clinical Notes" })}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.exportDoctorSummary", { defaultValue: "Export Doctor Summary" })}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.viewFollowup", { defaultValue: "View Follow-up Plan" })}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.downloadMyReport", { defaultValue: "Download My Report" })}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled>
                    {t("dashboard.sendCase", { defaultValue: "Send Case to Doctor" })}
                  </button>
                </>
              )}
            </div>
            <p className="role-dashboard-hint" style={{ marginTop: 12 }}>
              {t("dashboard.notifications", { defaultValue: "Notifications" })}: {notifications.length}
            </p>
            {notifications.length > 0 && (
              <div className="notification-list">
                {notifications.slice(0, 5).map((n) => (
                  <div
                    key={n._id}
                    className={`notification-item ${n.isRead ? "read" : "unread"}`}
                  >
                    <div className="notification-body">
                      <strong>{n.title}</strong>
                      <span>{n.message}</span>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        className="history-note-btn"
                        onClick={() => handleMarkNotificationRead(n._id)}
                      >
                        {t("dashboard.markRead", { defaultValue: "Mark read" })}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="dash-grid">
          {/* ── Upload card ──────────────────────────────── */}
          <section className="card upload-card fade-up">
            <h2 className="section-title">{t("dashboard.uploadTitle")}</h2>

            {/* Drop zone */}
            <div
              className={`drop-zone ${dragging ? "dragging" : ""} ${preview ? "has-preview" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => !preview && fileInputRef.current?.click()}
            >
              {preview ? (
                <img src={preview} alt="preview" className="preview-img" />
              ) : (
                <div className="drop-placeholder">
                  <div className="drop-icon">📷</div>
                  <p>{t("dashboard.dragDrop", { defaultValue: "Drag & drop or" })} <span className="drop-link">{t("dashboard.browse", { defaultValue: "browse" })}</span></p>
                  <small>{t("dashboard.fileHelp", { defaultValue: "JPG, PNG, WEBP · max 10MB" })}</small>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => handleFile(e.target.files[0])}
            />

            {uploadError && (
              <div className="alert alert-error" style={{ marginTop: 14 }}>
                ⚠ {uploadError}
                {!user && uploadError.toLowerCase().includes("login") && (
                  <>
                    {" "}
                    <Link to="/login">{t("auth.signin")}</Link>
                  </>
                )}
              </div>
            )}

            <div className="upload-actions">
              {preview && (
                <button className="btn btn-ghost" onClick={handleReset}>
                  {t("dashboard.clear")}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={!file || analyzing}
                title={!user ? t("dashboard.loginFirstResult", { defaultValue: "Please login first to see result." }) : undefined}
                onClick={handleAnalyze}
                style={{ flex: 1 }}
              >
                {analyzing
                  ? <><span className="spinner" /> {t("dashboard.analyzing", { defaultValue: "Analyzing..." })}</>
                  : `🔍 ${t("dashboard.analyze")}`}
              </button>
            </div>
          </section>

          {/* ── Result card ──────────────────────────────── */}
          <section className="card result-card fade-up" style={{ animationDelay: "0.08s" }}>
            <h2 className="section-title">{t("dashboard.resultTitle")}</h2>

            {analyzing && (
              <div className="result-empty">
                <span className="spinner spinner-lg" />
                <p>{t("dashboard.runningInference", { defaultValue: "Running inference with 8× TTA..." })}</p>
              </div>
            )}

            {!analyzing && !result && (
              <div className="result-empty">
                <div className="result-empty-icon">🧬</div>
                <p>{t("dashboard.resultHint", { defaultValue: "Upload and analyze an image to see the prediction here." })}</p>
              </div>
            )}

            {!analyzing && result && (
              <div className="result-body">
                {/* Main badge */}
                <div
                  className="result-badge"
                  style={{ borderColor: riskColor(result.predictedClass) }}
                >
                  <span
                    className="result-class"
                    style={{ color: riskColor(result.predictedClass) }}
                  >
                    {result.predictedClass}
                  </span>
                  <span className="result-conf">{result.confidence}% {t("dashboard.confidence", { defaultValue: "confidence" })}</span>
                </div>

                {/* Risk chip */}
                <div
                  className="risk-chip"
                  style={{
                    background: result.isMalignant
                      ? "rgba(239,68,68,0.12)"
                      : "rgba(16,185,129,0.12)",
                    color: result.isMalignant ? "#fca5a5" : "#6ee7b7",
                    borderColor: result.isMalignant
                      ? "rgba(239,68,68,0.3)"
                      : "rgba(16,185,129,0.3)",
                  }}
                >
                  {result.isMalignant
                    ? t("dashboard.potentiallyMalignant", { defaultValue: "⚠ Potentially Malignant" })
                    : t("dashboard.likelyBenign", { defaultValue: "✓ Likely Benign" })}
                </div>

                {/* Probability bars */}
                {result.allProbabilities && (
                  <div className="conf-bars">
                    <p className="conf-title">{t("dashboard.classProbabilities", { defaultValue: "Class Probabilities" })}</p>
                    {Object.entries(result.allProbabilities)
                      .sort((a, b) => b[1] - a[1])
                      .map(([cls, pct]) => (
                        <ConfidenceBar
                          key={cls}
                          label={cls}
                          value={pct}
                          isTop={cls === result.predictedClass}
                        />
                      ))}
                  </div>
                )}

                <p className="disclaimer">
                  {t("dashboard.disclaimer", { defaultValue: "⚠ For educational purposes only. Always consult a qualified dermatologist." })}
                </p>
              </div>
            )}
          </section>
        </div>

        {user ? (
          <section className="card history-card fade-up" style={{ animationDelay: "0.14s" }} id="history">
            <div className="history-header">
              <h2 className="section-title" style={{ margin: 0 }}>
                {t("dashboard.historyTitle")}
              </h2>
              <span className="history-count">
                {history.length} {t("dashboard.records")}
              </span>
            </div>

            {histLoading && (
              <div className="result-empty" style={{ paddingBlock: 32 }}>
                <span className="spinner spinner-lg" />
              </div>
            )}

            {!histLoading && histError && (
              <div className="alert alert-error">{histError}</div>
            )}

            {!histLoading && !histError && history.length === 0 && (
              <p className="empty-history">
                {t("dashboard.noAnalyses", { defaultValue: "No analyses yet. Upload an image to get started." })}
              </p>
            )}

            {!histLoading && history.length > 0 && (
              <div className="history-list">
                {history.map((item) => (
                  <HistoryItem
                    key={item._id}
                    item={item}
                    onDelete={handleDelete}
                    onDownloadReport={handleDownloadReport}
                    onUpdateNotes={handleUpdateNotes}
                    canReview={isDoctor}
                    t={t}
                  />
                ))}
              </div>
            )}
          </section>
        ) : null}

      <p className="page-disclaimer" id="admin">
        {isDoctor
          ? t("dashboard.doctorToolsMsg", { defaultValue: "Doctor tools are available in your dashboard panel." })
          : t("dashboard.adminAccessMsg", { defaultValue: "Admin access is available from the login page." })}{" "}
        {t("dashboard.footerDisclaimer", {
          defaultValue: "DermaVision AI uses a Swin Transformer model trained on dermatological datasets and should not replace professional medical advice.",
        })}
      </p>
    </main>
  );
}
