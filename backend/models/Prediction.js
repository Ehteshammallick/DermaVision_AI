// ─────────────────────────────────────────────────────────────
//  Prediction Model  –  stores each analysis result
// ─────────────────────────────────────────────────────────────
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    imagePath: {
      type: String,
      required: true,
    },
    imageOriginalName: {
      type: String,
    },
    predictedClass: {
      type: String,
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
    },
    allProbabilities: {
      type: Map,
      of: Number,
    },
    // Derived from predicted class for easy filtering
    isMalignant: {
      type: Boolean,
      default: false,
    },
    doctorNotes: {
      type: String,
      default: "",
      trim: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    reportStatus: {
      type: String,
      enum: ["pending", "ready"],
      default: "ready",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Prediction", predictionSchema);
