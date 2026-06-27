// ─────────────────────────────────────────────────────────────
//  Analyze Route – POST /api/analyze
//  Accepts patient form + image, forwards to Python ML server,
//  stores analysis in MongoDB, returns analysis record.
// ─────────────────────────────────────────────────────────────
const express = require("express");
const fs = require("fs");
const fetch = require("node-fetch");
const FormData = require("form-data");
const upload = require("../middleware/uploadMiddleware");
const { protect } = require("../middleware/authMiddleware");
const Analysis = require("../models/Analysis");

const router = express.Router();

function computeSeverity(confidenceScore = 0, predictedDisease = "") {
  const d = String(predictedDisease || "").toLowerCase();
  // Simple heuristic; can be replaced with a real mapping later.
  if (d.includes("melanoma") || d.includes("carcinoma")) return "High";
  if (confidenceScore >= 75) return "Medium";
  return "Low";
}

function computeRecommendation(severity) {
  if (severity === "High") return "Consult a dermatologist urgently.";
  if (severity === "Medium") return "Consider visiting a dermatologist for confirmation.";
  return "Monitor symptoms and consult a doctor if it worsens.";
}

router.post("/analyze", protect, upload.single("image"), async (req, res) => {
  const { patientName, age, gender, symptoms } = req.body;
  if (!patientName || !age || !gender) {
    return res.status(400).json({ error: "patientName, age, and gender are required." });
  }
  if (!req.file) {
    return res.status(400).json({ error: "No image file provided." });
  }

  const ML_API = process.env.ML_API_URL || "http://localhost:5000/predict";

  try {
    const formData = new FormData();
    formData.append("image", fs.createReadStream(req.file.path), {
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
    if (mlData.error) throw new Error(mlData.error);

    const predictedDisease = mlData.predicted_class;
    const confidenceScore = Number(mlData.confidence);
    const severity = computeSeverity(confidenceScore, predictedDisease);
    const recommendation = computeRecommendation(severity);

    const analysis = await Analysis.create({
      userId: req.user._id,
      patientName: String(patientName).trim(),
      age: Number(age),
      gender: String(gender).trim(),
      symptoms: String(symptoms || "").trim(),
      uploadedImage: `/uploads/${req.file.filename}`,
      predictedDisease,
      confidenceScore,
      severity,
      recommendation,
      reportUrl: "",
    });

    res.json({
      message: "Analysis complete.",
      analysis,
      ml: {
        predictedDisease,
        confidenceScore,
        allProbabilities: mlData.all_probs || null,
      },
    });
  } catch (err) {
    console.error("Analyze error:", err.message);
    if (err.code === "ECONNREFUSED" || err.message.includes("fetch")) {
      return res.status(503).json({
        error:
          "ML model server is not reachable. Please ensure the Python backend (app.py) is running on port 5000.",
      });
    }
    res.status(500).json({ error: err.message || "Analyze failed." });
  }
});

module.exports = router;

