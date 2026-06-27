// ─────────────────────────────────────────────────────────────
//  Analysis Model – stores patient form + ML output + report URL
// ─────────────────────────────────────────────────────────────
const mongoose = require("mongoose");

const analysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    patientName: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 0, max: 130 },
    gender: { type: String, required: true, trim: true },
    symptoms: { type: String, default: "", trim: true },

    uploadedImage: { type: String, required: true }, // /uploads/...
    predictedDisease: { type: String, required: true, trim: true },
    confidenceScore: { type: Number, required: true }, // 0..100
    severity: { type: String, required: true, trim: true }, // Low/Medium/High
    recommendation: { type: String, required: true, trim: true },
    reportUrl: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Analysis", analysisSchema);

