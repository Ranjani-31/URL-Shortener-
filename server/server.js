
const app = require('./index');
const connectDB = require('./config/db');
const { connectRedis } = require('./config/redis');
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    try {
      await connectRedis();
    } catch (error) {
      console.error("Redis unavailable; continuing without redirect caching:", error);
    }
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();