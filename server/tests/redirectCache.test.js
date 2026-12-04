jest.mock("../config/redis", () => ({
  redisClient: {
    isReady: true,
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  },
}));

jest.mock("../models/url.schema", () => ({
  findOne: jest.fn(),
}));

jest.mock("../models/clickEvent.schema", () => ({}));
jest.mock("../utils/recordClick", () => jest.fn());

const Url = require("../models/url.schema");
const { redisClient } = require("../config/redis");
const recordClick = require("../utils/recordClick");
const { redirectUrl } = require("../controllers/url.controller");
const {
  getCachedRedirect,
  cacheRedirect,
  invalidateRedirect,
} = require("../utils/redirectCache");

describe("redirect Redis cache", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    redisClient.isReady = true;
  });

  test("redirects from cache without querying MongoDB", async () => {
    redisClient.get.mockResolvedValue(JSON.stringify({
      linkId: "link-id",
      userId: "user-id",
      originalUrl: "https://example.com",
      expiresAt: null,
    }));
    const req = {
      params: { shortCode: "cached" },
      headers: {},
      ip: "127.0.0.1",
    };
    const res = { redirect: jest.fn() };

    await redirectUrl(req, res);

    expect(Url.findOne).not.toHaveBeenCalled();
    expect(redisClient.get).toHaveBeenCalledTimes(1);
    expect(res.redirect).toHaveBeenCalledWith(302, "https://example.com");
  });

  test("sends the redirect before scheduling click processing", async () => {
    redisClient.get.mockResolvedValue(JSON.stringify({
      linkId: "link-id",
      userId: "user-id",
      originalUrl: "https://example.com",
      expiresAt: null,
    }));
    const scheduledTasks = [];
    const setImmediateSpy = jest.spyOn(global, "setImmediate").mockImplementation((task) => {
      scheduledTasks.push(task);
      return 0;
    });
    const req = {
      params: { shortCode: "cached" },
      headers: {},
      ip: "127.0.0.1",
    };
    const res = { redirect: jest.fn() };

    try {
      await redirectUrl(req, res);

      expect(res.redirect).toHaveBeenCalledWith(302, "https://example.com");
      expect(recordClick).not.toHaveBeenCalled();
      expect(scheduledTasks).toHaveLength(1);

      scheduledTasks[0]();
      expect(recordClick).toHaveBeenCalledWith(expect.objectContaining({
        linkId: "link-id",
        userId: "user-id",
      }));
    } finally {
      setImmediateSpy.mockRestore();
    }
  });

  test("loads a cache miss from MongoDB and populates Redis", async () => {
    redisClient.get.mockResolvedValue(null);
    Url.findOne.mockResolvedValue({
      _id: "link-id",
      userId: "user-id",
      originalUrl: "https://example.com",
      expiresAt: null,
    });
    const req = {
      params: { shortCode: "new" },
      headers: {},
      ip: "127.0.0.1",
    };
    const res = { redirect: jest.fn() };

    await redirectUrl(req, res);

    expect(Url.findOne).toHaveBeenCalledWith({
      shortCode: "new",
      isActive: true,
    });
    expect(redisClient.set).toHaveBeenCalledWith(
      "redirect:new",
      expect.stringContaining('"originalUrl":"https://example.com"'),
      { EX: 300 },
    );
    expect(res.redirect).toHaveBeenCalledWith(302, "https://example.com");
  });

  test("redirects from MongoDB when Redis is unavailable", async () => {
    redisClient.isReady = false;
    Url.findOne.mockResolvedValue({
      _id: "link-id",
      userId: "user-id",
      originalUrl: "https://example.com",
      expiresAt: null,
    });
    const req = {
      params: { shortCode: "offline" },
      headers: {},
      ip: "127.0.0.1",
    };
    const res = { redirect: jest.fn() };

    await redirectUrl(req, res);

    expect(Url.findOne).toHaveBeenCalled();
    expect(redisClient.get).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(302, "https://example.com");
  });

  test("returns null when Redis is unavailable", async () => {
    redisClient.isReady = false;

    await expect(getCachedRedirect("offline")).resolves.toBeNull();
    expect(redisClient.get).not.toHaveBeenCalled();
  });

  test("invalidates the cached redirect by short code", async () => {
    await invalidateRedirect("updated");

    expect(redisClient.del).toHaveBeenCalledWith("redirect:updated");
  });

  test("does not cache links past their expiration time", async () => {
    await cacheRedirect("expired", {
      linkId: "link-id",
      userId: "user-id",
      originalUrl: "https://example.com",
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });

    expect(redisClient.set).not.toHaveBeenCalled();
  });
});
