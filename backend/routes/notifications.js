const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const Notification = require("../models/Notification");

const router = express.Router();

// GET /api/notifications
router.get("/notifications", protect, async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ notifications });
  } catch (err) {
    console.error("Notifications fetch error:", err.message);
    res.status(500).json({ error: "Could not fetch notifications." });
  }
});

// PATCH /api/notifications/:id/read
router.patch("/notifications/:id/read", protect, async (req, res) => {
  try {
    const item = await Notification.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!item) return res.status(404).json({ error: "Notification not found." });

    item.isRead = true;
    item.readAt = new Date();
    await item.save();
    res.json({ message: "Notification marked as read.", notification: item });
  } catch (err) {
    console.error("Notifications read error:", err.message);
    res.status(500).json({ error: "Could not update notification." });
  }
});

module.exports = router;
