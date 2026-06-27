// ─────────────────────────────────────────────────────────────
//  Upload Route  –  POST /api/upload
//  Accepts a multipart image, saves it, returns the file path
// ─────────────────────────────────────────────────────────────
const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const upload   = require("../middleware/uploadMiddleware");

const router = express.Router();

// POST /api/upload  (protected)
router.post("/upload", protect, upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image file provided." });
  }

  // Return the server-accessible path to the saved file
  const imageUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;

  res.json({
    message: "Image uploaded successfully.",
    filename: req.file.filename,
    imageUrl,
    originalName: req.file.originalname,
  });
});

module.exports = router;
