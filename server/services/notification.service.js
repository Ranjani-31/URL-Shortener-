const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");
const User = require("../models/user.schema");

const emailTypes = new Set(["EXPIRY", "BILLING", "SECURITY"]);
const clientsByUser = new Map();
let emailTransport;

function getEmailTransport() {
  if (emailTransport) return emailTransport;

  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) {
    return null;
  }

  emailTransport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    ...(process.env.SMTP_USER && process.env.SMTP_PASSWORD
      ? {
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          },
        }
      : {}),
  });

  return emailTransport;
}

function emitToUser(userId, notification) {
  const clients = clientsByUser.get(String(userId));
  if (!clients) return;

  const payload = JSON.stringify(notification);
  for (const response of clients) {
    try {
      response.write(`event: notification\ndata: ${payload}\n\n`);
    } catch (error) {
      console.error("Unable to deliver notification over SSE:", error);
      clients.delete(response);
    }
  }
}

function addClient(userId, response) {
  const key = String(userId);
  let clients = clientsByUser.get(key);
  if (!clients) {
    clients = new Set();
    clientsByUser.set(key, clients);
  }
  clients.add(response);

  return () => {
    clients.delete(response);
    if (clients.size === 0) clientsByUser.delete(key);
  };
}

async function sendEmail(notification) {
  const transport = getEmailTransport();
  if (!transport) {
    console.warn("Notification email not sent: configure SMTP_HOST and SMTP_FROM.");
    return;
  }

  const user = await User.findById(notification.userId).select("email").lean();
  if (!user?.email) {
    console.warn(`Notification email not sent: no email found for user ${notification.userId}.`);
    return;
  }

  await transport.sendMail({
    from: process.env.SMTP_FROM,
    to: user.email,
    subject: notification.title,
    text: notification.message,
  });
}

async function createNotification(data) {
  let notification;
  try {
    notification = await Notification.create(data);
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }

  const serialized = notification.toObject();
  emitToUser(data.userId, serialized);

  if (emailTypes.has(data.type)) {
    try {
      await sendEmail(notification);
    } catch (error) {
      console.error(`Unable to send ${data.type} notification email:`, error);
    }
  }

  return serialized;
}

module.exports = {
  addClient,
  createNotification,
};
