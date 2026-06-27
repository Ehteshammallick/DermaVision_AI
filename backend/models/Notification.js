const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["report_ready", "followup_reminder", "doctor_feedback"],
      required: true,
    },
    channel: {
      type: String,
      enum: ["email", "sms", "whatsapp", "in_app"],
      default: "email",
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    sentTo: { type: String, default: "" },
    status: {
      type: String,
      enum: ["queued", "sent", "failed"],
      default: "queued",
    },
    meta: {
      type: Object,
      default: {},
    },
    sentAt: { type: Date },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);
