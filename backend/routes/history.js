// ─────────────────────────────────────────────────────────────
//  History Route  –  GET /api/history
//  Returns the authenticated user's analysis history
// ─────────────────────────────────────────────────────────────
const express    = require("express");
const { protect } = require("../middleware/authMiddleware");
const PDFDocument = require("pdfkit");
const Prediction = require("../models/Prediction");
const User = require("../models/User");
const { sendDoctorFeedbackNotification } = require("../services/notificationService");

const router = express.Router();
const isStaff = (user) => ["doctor", "admin"].includes(user?.role);

// GET /api/history  (protected)
router.get("/history", protect, async (req, res) => {
  try {
    const scope = isStaff(req.user) ? {} : { userId: req.user._id };
    const predictions = await Prediction.find(scope)
      .sort({ createdAt: -1 })   // newest first
      .limit(50);                 // cap at 50 records

    res.json({ predictions });
  } catch (err) {
    console.error("History error:", err.message);
    res.status(500).json({ error: "Could not fetch prediction history." });
  }
});

// GET /api/history/:id  –  fetch single record
router.get("/history/:id", protect, async (req, res) => {
  try {
    const query = { _id: req.params.id };
    if (!isStaff(req.user)) query.userId = req.user._id;
    const prediction = await Prediction.findOne(query);
    if (!prediction) return res.status(404).json({ error: "Record not found." });
    res.json({ prediction });
  } catch (err) {
    console.error("Get history item error:", err.message);
    res.status(500).json({ error: "Could not fetch record." });
  }
});

// DELETE /api/history/:id  –  delete a single record
router.delete("/history/:id", protect, async (req, res) => {
  try {
    const query = { _id: req.params.id };
    if (!isStaff(req.user)) query.userId = req.user._id;
    const prediction = await Prediction.findOne(query);

    if (!prediction) {
      return res.status(404).json({ error: "Record not found." });
    }

    await prediction.deleteOne();
    res.json({ message: "Record deleted." });
  } catch (err) {
    console.error("Delete error:", err.message);
    res.status(500).json({ error: "Could not delete prediction." });
  }
});

// PATCH /api/history/:id/notes  – staff doctor notes
router.patch("/history/:id/notes", protect, async (req, res) => {
  if (!isStaff(req.user)) {
    return res.status(403).json({ error: "Forbidden. Staff access only." });
  }

  try {
    const notes = String(req.body?.doctorNotes || "").trim();
    const prediction = await Prediction.findById(req.params.id);
    if (!prediction) return res.status(404).json({ error: "Record not found." });

    prediction.doctorNotes = notes;
    prediction.reviewedBy = req.user._id;
    prediction.reportStatus = "ready";
    await prediction.save();
    const owner = await User.findById(prediction.userId).select("name email");
    await sendDoctorFeedbackNotification({
      user: owner,
      predictionId: prediction._id,
    });

    res.json({ message: "Doctor notes updated.", prediction });
  } catch (err) {
    console.error("Update notes error:", err.message);
    res.status(500).json({ error: "Could not update doctor notes." });
  }
});

// GET /api/history/:id/report.pdf  – download PDF report
router.get("/history/:id/report.pdf", protect, async (req, res) => {
  try {
    const query = { _id: req.params.id };
    if (!isStaff(req.user)) query.userId = req.user._id;
    const prediction = await Prediction.findOne(query);
    if (!prediction) return res.status(404).json({ error: "Record not found." });

    const owner = await User.findById(prediction.userId).select(
      "name email phone age gender"
    );
    if (!owner) return res.status(404).json({ error: "Report user not found." });

    const filename = `dermavision-report-${prediction._id}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=\"${filename}\"`);

    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);

    doc.fontSize(20).text("DermaVision AI - Skin Analysis Report");
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor("#666666").text(`Generated: ${new Date().toLocaleString()}`);
    doc.fillColor("#000000");

    doc.moveDown(1);
    doc.fontSize(14).text("Patient Details", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Name: ${owner.name || "-"}`);
    doc.text(`Email: ${owner.email || "-"}`);
    doc.text(`Phone: ${owner.phone || "-"}`);
    doc.text(`Age: ${owner.age ?? "-"}`);
    doc.text(`Gender: ${owner.gender || "-"}`);

    doc.moveDown(1);
    doc.fontSize(14).text("Prediction Summary", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(`Predicted Class: ${prediction.predictedClass}`);
    doc.text(`Confidence: ${prediction.confidence}%`);
    doc.text(`Risk Flag: ${prediction.isMalignant ? "Potentially Malignant" : "Likely Benign"}`);
    doc.text(`Image: ${prediction.imageOriginalName || prediction.imagePath}`);
    doc.text(`Analyzed At: ${new Date(prediction.createdAt).toLocaleString()}`);

    doc.moveDown(1);
    doc.fontSize(14).text("Doctor Notes", { underline: true });
    doc.moveDown(0.4);
    doc.fontSize(11).text(prediction.doctorNotes || "No doctor notes added yet.");

    if (prediction.allProbabilities && Object.keys(prediction.allProbabilities).length > 0) {
      doc.moveDown(1);
      doc.fontSize(14).text("Class Probabilities", { underline: true });
      doc.moveDown(0.4);
      const probs = prediction.allProbabilities instanceof Map
        ? Object.fromEntries(prediction.allProbabilities)
        : prediction.allProbabilities;
      Object.entries(probs)
        .sort((a, b) => b[1] - a[1])
        .forEach(([cls, value]) => {
          doc.fontSize(11).text(`${cls}: ${value}%`);
        });
    }

    doc.moveDown(1.2);
    doc
      .fontSize(9)
      .fillColor("#555555")
      .text(
        "Important: This report is AI-assisted and for educational support only. It is not a final medical diagnosis. Please consult a qualified dermatologist."
      );

    doc.end();
  } catch (err) {
    console.error("PDF report error:", err.message);
    res.status(500).json({ error: "Could not generate PDF report." });
  }
});

module.exports = router;
