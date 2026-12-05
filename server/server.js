const app = require('./index');

const connectDB = require('./config/db');
const { connectRedis } = require('./config/redis');
const { startNotificationWorker } = require('./workers/notification.worker');
const PORT = process.env.PORT || 5000;
console.log("Environment:", process.env.PORT);
const startServer = async () => {
  try {
    await connectDB();
    try {
      await connectRedis();
    } catch (error) {
      console.error("Redis unavailable; continuing without redirect caching:", error);
    }
    startNotificationWorker();
    app.listen(PORT, () => {

      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();