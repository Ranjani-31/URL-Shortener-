const router = require("express").Router();
const authenticate = require("../middlewares/auth.middleware");
const {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  streamNotifications,
} = require("../controllers/notification.controller");

router.use(authenticate);
router.get("/", getNotifications);
router.get("/events", streamNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:id/read", markNotificationRead);
router.delete("/:id", deleteNotification);

module.exports = router;
