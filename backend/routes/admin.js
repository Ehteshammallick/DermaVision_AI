// ─────────────────────────────────────────────────────────────
//  Admin Routes – staff dashboards
// ─────────────────────────────────────────────────────────────
const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { requireStaff } = require("../middleware/adminMiddleware");
const User = require("../models/User");
const Prediction = require("../models/Prediction");

const router = express.Router();

// GET /api/admin/users  (staff)
router.get("/admin/users", protect, requireStaff, async (req, res) => {
  const users = await User.find({})
    .select("name email phone role createdAt")
    .sort({ createdAt: -1 })
    .limit(500);
  res.json({ users });
});

// DELETE /api/admin/user/:id (staff)
router.delete("/admin/user/:id", protect, requireStaff, async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found." });
  await user.deleteOne();
  res.json({ message: "User deleted." });
});

// GET /api/admin/reports (staff)
router.get("/admin/reports", protect, requireStaff, async (req, res) => {
  const reports = await Prediction.find({})
    .sort({ createdAt: -1 })
    .limit(500);
  res.json({ reports });
});

// GET /api/admin/stats (staff)
router.get("/admin/stats", protect, requireStaff, async (req, res) => {
  const [totalUsers, totalReports] = await Promise.all([
    User.countDocuments({}),
    Prediction.countDocuments({}),
  ]);

  const mostCommon = await Prediction.aggregate([
    { $group: { _id: "$predictedClass", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 1 },
  ]);

  res.json({
    totalUsers,
    totalReports,
    totalUploadedImages: totalReports,
    mostCommonDisease: mostCommon[0]?._id || null,
  });
});

module.exports = router;

