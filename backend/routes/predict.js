// ─────────────────────────────────────────────────────────────
//  Predict Route  –  POST /api/predict
//  Forwards saved image to the Python Flask ML API,
//  persists the result in MongoDB, returns prediction.
// ─────────────────────────────────────────────────────────────
const express    = require("express");
const fs         = require("fs");
const path       = require("path");
const fetch      = require("node-fetch");
const FormData   = require("form-data");
const { protect }  = require("../middleware/authMiddleware");
const upload       = require("../middleware/uploadMiddleware");
const Prediction   = require("../models/Prediction");
const User = require("../models/User");
const { sendReportReadyNotification } = require("../services/notificationService");

const router = express.Router();

// POST /api/predict  (protected)
// Accepts an image directly (upload + predict in one step)
router.post("/predict", protect, upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image file provided." });
  }

  const filePath = req.file.path;
  const ML_API   = process.env.ML_API_URL || "http://localhost:5000/predict";

  try {
    // ── Forward image to Python ML server ─────────────────────
    const formData = new FormData();
    formData.append("image", fs.createReadStream(filePath), {
      filename: req.file.originalname,
      contentType: req.file.mimetype,
    });

    const mlResponse = await fetch(ML_API, {
      method: "POST",
      body: formData,
      headers: formData.getHeaders(),
    });

    if (!mlResponse.ok) {
      const errText = await mlResponse.text();
      throw new Error(`ML API error (${mlResponse.status}): ${errText}`);
    }

    const mlData = await mlResponse.json();

    if (mlData.error) {
      throw new Error(mlData.error);
    }

    // ── Build a map of class probabilities ────────────────────
    const allProbsMap = {};
    if (mlData.all_probs) {
      Object.entries(mlData.all_probs).forEach(([cls, prob]) => {
        allProbsMap[cls] = prob;
      });
    }

    // ── Determine if malignant (case-insensitive check) ───────
    const isMalignant = mlData.predicted_class
      ? mlData.predicted_class.toLowerCase().includes("malignant")
      : false;

    // ── Persist prediction to MongoDB ─────────────────────────
    const prediction = await Prediction.create({
      userId:            req.user._id,
      imagePath:         `/uploads/${req.file.filename}`,
      imageOriginalName: req.file.originalname,
      predictedClass:    mlData.predicted_class,
      confidence:        mlData.confidence,
      allProbabilities:  allProbsMap,
      isMalignant,
    });

    const owner = await User.findById(req.user._id).select("name email");
    await sendReportReadyNotification({
      user: owner,
      predictionId: prediction._id,
    });

    res.json({
      message: "Analysis complete.",
      prediction: {
        id:             prediction._id,
        predictedClass: prediction.predictedClass,
        confidence:     prediction.confidence,
        allProbabilities: mlData.all_probs,
        isMalignant:    prediction.isMalignant,
        imageUrl:       `${req.protocol}://${req.get("host")}${prediction.imagePath}`,
        createdAt:      prediction.createdAt,
      },
    });
  } catch (err) {
    console.error("Predict error:", err.message);

    // If ML server is unreachable give a helpful message
    if (err.code === "ECONNREFUSED" || err.message.includes("fetch")) {
      return res.status(503).json({
        error: "ML model server is not reachable. Please ensure the Python backend (app.py) is running on port 5000.",
      });
    }

    res.status(500).json({ error: err.message || "Prediction failed." });
  }
});

module.exports = router;
