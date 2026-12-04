const Url = require("../models/url.schema");
const { createNotification } = require("../services/notification.service");

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;
let checkInProgress = false;

async function checkExpiringLinks() {
  if (checkInProgress) return;
  checkInProgress = true;

  try {
    const now = new Date();
    const expiringLinks = await Url.find({
      isActive: true,
      expiresAt: { $gt: now, $lte: new Date(now.getTime() + DAY_IN_MS) },
    })
      .select("_id userId shortCode expiresAt")
      .lean();

    await Promise.all(expiringLinks.map((link) => createNotification({
      userId: link.userId,
      eventId: `expiry:${link._id}:${link.expiresAt.toISOString()}`,
      type: "EXPIRY",
      title: "Short link expiring soon",
      message: `Your short link /${link.shortCode} expires within 24 hours.`,
      linkId: link._id,
    })));
  } catch (error) {
    console.error("Unable to check expiring links for notifications:", error);
  } finally {
    checkInProgress = false;
  }
}

function startNotificationWorker() {
  void checkExpiringLinks();
  const interval = setInterval(() => void checkExpiringLinks(), CHECK_INTERVAL_MS);
  interval.unref();
}

module.exports = { checkExpiringLinks, startNotificationWorker };
