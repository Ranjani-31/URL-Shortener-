const { redisClient } = require("../config/redis");

const REDIRECT_CACHE_PREFIX = "redirect:";
const REDIRECT_CACHE_TTL_SECONDS = 300;

async function getCachedRedirect(shortCode) {
  if (!redisClient.isReady) {
    return null;
  }

  try {
    const value = await redisClient.get(`${REDIRECT_CACHE_PREFIX}${shortCode}`);
    if (!value) {
      return null;
    }

    const redirect = JSON.parse(value);
    if (
      typeof redirect.linkId !== "string" ||
      typeof redirect.userId !== "string" ||
      typeof redirect.originalUrl !== "string"
    ) {
      throw new Error("Invalid redirect cache entry");
    }

    return redirect;
  } catch (error) {
    console.error("Redis redirect cache read failed:", error);
    return null;
  }
}

async function cacheRedirect(shortCode, redirect) {
  if (!redisClient.isReady) {
    return;
  }

  let ttl = REDIRECT_CACHE_TTL_SECONDS;
  if (redirect.expiresAt) {
    const secondsUntilExpiration = Math.floor(
      (new Date(redirect.expiresAt).getTime() - Date.now()) / 1000,
    );
    if (secondsUntilExpiration <= 0) {
      return;
    }
    ttl = Math.min(ttl, secondsUntilExpiration);
  }

  try {
    await redisClient.set(
      `${REDIRECT_CACHE_PREFIX}${shortCode}`,
      JSON.stringify(redirect),
      { EX: ttl },
    );
  } catch (error) {
    console.error("Redis redirect cache write failed:", error);
  }
}

async function invalidateRedirect(shortCode) {
  if (!redisClient.isReady) {
    return;
  }

  try {
    await redisClient.del(`${REDIRECT_CACHE_PREFIX}${shortCode}`);
  } catch (error) {
    console.error("Redis redirect cache invalidation failed:", error);
  }
}

module.exports = {
  getCachedRedirect,
  cacheRedirect,
  invalidateRedirect,
};
