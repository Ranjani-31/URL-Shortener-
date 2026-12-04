
const { createClient } = require("redis");

async function testRedis() {
  const redisClient = createClient({
    url: "redis://localhost:6379",
  });

  redisClient.on("error", (err) => {
    console.error("Redis error:", err);
  });

  await redisClient.connect();

  console.log("Redis connected successfully");

  await redisClient.set("message", "Hello Redis");

  const value = await redisClient.get("message");

  console.log(value);

  await redisClient.quit();
}

testRedis().catch(console.error);
