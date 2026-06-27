const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function queueAndOptionallyEmail({
  user,
  type,
  title,
  message,
  subject,
  meta = {},
}) {
  if (!user?._id) return null;
  const notification = await Notification.create({
    userId: user._id,
    type,
    channel: "email",
    title,
    message,
    sentTo: user.email || "",
    meta,
  });

  if (!user.email) return notification;
  const transporter = createTransporter();
  if (!transporter) return notification;

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject,
      text: `Hello ${user.name || "User"}, ${message}`,
    });
    notification.status = "sent";
    notification.sentAt = new Date();
    await notification.save();
  } catch (err) {
    notification.status = "failed";
    await notification.save();
    console.error("Notification send error:", err.message);
  }

  return notification;
}

async function sendReportReadyNotification({ user, predictionId }) {
  const reportUrl = `${process.env.APP_BASE_URL || "http://localhost:3000"}/dashboard`;
  return queueAndOptionallyEmail({
    user,
    type: "report_ready",
    title: "DermaVision report is ready",
    message: `your latest skin analysis report is ready. Open ${reportUrl} to review and download it.`,
    subject: "DermaVision report is ready",
    meta: { predictionId, reportUrl },
  });
}

async function sendDoctorFeedbackNotification({ user, predictionId }) {
  const reportUrl = `${process.env.APP_BASE_URL || "http://localhost:3000"}/dashboard`;
  return queueAndOptionallyEmail({
    user,
    type: "doctor_feedback",
    title: "Doctor added feedback",
    message: `a doctor has added notes to your report. Open ${reportUrl} to view updates.`,
    subject: "Doctor feedback on your DermaVision report",
    meta: { predictionId, reportUrl },
  });
}

async function sendFollowupReminderNotification({ user, predictionId }) {
  const reportUrl = `${process.env.APP_BASE_URL || "http://localhost:3000"}/dashboard`;
  return queueAndOptionallyEmail({
    user,
    type: "followup_reminder",
    title: "Follow-up reminder",
    message: `it is time for a follow-up skin scan. Open ${reportUrl} and upload a fresh image.`,
    subject: "DermaVision follow-up reminder",
    meta: { predictionId, reportUrl },
  });
}

module.exports = {
  sendReportReadyNotification,
  sendDoctorFeedbackNotification,
  sendFollowupReminderNotification,
};
