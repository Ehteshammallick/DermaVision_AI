const cron = require("node-cron");
const Prediction = require("../models/Prediction");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { sendFollowupReminderNotification } = require("./notificationService");

let started = false;

function shouldRunScheduler() {
  return process.env.ENABLE_REMINDER_CRON !== "false";
}

async function runFollowupReminderPass() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const targets = await Prediction.find({
    createdAt: { $lte: sevenDaysAgo },
  })
    .sort({ createdAt: -1 })
    .limit(200);

  for (const prediction of targets) {
    const already = await Notification.findOne({
      userId: prediction.userId,
      type: "followup_reminder",
      "meta.predictionId": String(prediction._id),
      createdAt: { $gte: sevenDaysAgo },
    });
    if (already) continue;

    const user = await User.findById(prediction.userId).select("name email");
    if (!user) continue;
    await sendFollowupReminderNotification({
      user,
      predictionId: prediction._id,
    });
  }
}

function startReminderScheduler() {
  if (started || !shouldRunScheduler()) return;
  started = true;

  cron.schedule("0 10 * * *", async () => {
    try {
      await runFollowupReminderPass();
      console.log("[OK] Follow-up reminder pass completed");
    } catch (err) {
      console.error("Follow-up reminder pass failed:", err.message);
    }
  });

  setTimeout(() => {
    runFollowupReminderPass().catch((err) =>
      console.error("Initial follow-up reminder pass failed:", err.message)
    );
  }, 5000);
}

module.exports = { startReminderScheduler };
