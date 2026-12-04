const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const AppError = require("../utils/AppError");
const { addClient } = require("../services/notification.service");

const LATEST_LIMIT = 50;

function validateNotificationId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Notification not found.", 404);
  }
}

exports.getNotifications = async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(LATEST_LIMIT)
      .lean(),
    Notification.countDocuments({ userId: req.user.id, isRead: false }),
  ]);

  return res.status(200).json({
    status: "success",
    data: { notifications, unreadCount },
  });
};

exports.streamNotifications = (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");

  const removeClient = addClient(req.user.id, res);
  const heartbeat = setInterval(() => res.write(": keep-alive\n\n"), 25000);
  heartbeat.unref();

  req.on("close", () => {
    clearInterval(heartbeat);
    removeClient();
  });
};

exports.markNotificationRead = async (req, res) => {
  validateNotificationId(req.params.id);
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { isRead: true },
    { new: true },
  );
  if (!notification) throw new AppError("Notification not found.", 404);

  return res.status(200).json({ status: "success", data: notification });
};

exports.markAllNotificationsRead = async (req, res) => {
  await Notification.updateMany(
    { userId: req.user.id, isRead: false },
    { isRead: true },
  );
  return res.status(200).json({ status: "success" });
};

exports.deleteNotification = async (req, res) => {
  validateNotificationId(req.params.id);

  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
  });
  if (!notification) throw new AppError("Notification not found.", 404);

  return res.status(200).json({ status: "success" });
};
