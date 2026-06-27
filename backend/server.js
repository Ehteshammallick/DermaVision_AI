// ─────────────────────────────────────────────────────────────
//  DermaVision AI  –  Express Server Entry Point
// ─────────────────────────────────────────────────────────────
const express = require("express");
const cors    = require("cors");
const dotenv  = require("dotenv");
const path    = require("path");

dotenv.config();

const { connectDB, getDbStatus } = require("./config/db");
const authRoutes    = require("./routes/auth");
const uploadRoutes  = require("./routes/upload");
const predictRoutes = require("./routes/predict");
const historyRoutes = require("./routes/history");
const analyzeRoutes = require("./routes/analyze");
const adminRoutes   = require("./routes/admin");
const notificationRoutes = require("./routes/notifications");
const { startReminderScheduler } = require("./services/reminderScheduler");

// Connect to MongoDB
connectDB();
startReminderScheduler();

const app = express();

// ── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: "http://localhost:3000", credentials: true }));
app.use(express.json());

// Serve uploaded images as static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ── Routes ────────────────────────────────────────────────────
app.use("/api/auth",    authRoutes);
app.use("/api",         uploadRoutes);
app.use("/api",         predictRoutes);
app.use("/api",         historyRoutes);
app.use("/api",         analyzeRoutes);
app.use("/api",         adminRoutes);
app.use("/api",         notificationRoutes);

// ── Health check ──────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  const db = getDbStatus();
  res.status(db.ready ? 200 : 503).json({
    status: "DermaVision API is running 🚀",
    database: db.ready ? "connected" : "unavailable",
    error: db.error?.message || null,
  });
});

// ── Global error handler ──────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("Server Error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✅ DermaVision backend running on http://localhost:${PORT}`);
});
