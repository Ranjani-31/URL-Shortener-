jest.mock("../models/clickEvent.schema", () => ({
  create: jest.fn().mockResolvedValue({}),
}));

jest.mock("../models/url.schema", () => ({
  findByIdAndUpdate: jest.fn(),
}));

jest.mock("../services/notification.service", () => ({
  createNotification: jest.fn().mockResolvedValue({}),
}));

jest.mock("ua-parser-js", () => jest.fn().mockImplementation(() => ({
  getDevice: () => ({ type: null }),
  getBrowser: () => ({ name: "Test browser" }),
})));

jest.mock("geoip-lite", () => ({ lookup: jest.fn().mockReturnValue(null) }));

const Url = require("../models/url.schema");
const { createNotification } = require("../services/notification.service");
const recordClick = require("../utils/recordClick");

describe("click milestone notifications", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("creates in-app alerts only when the incremented count reaches a milestone", async () => {
    for (const clickCount of [100, 101, 1000, 10000]) {
      Url.findByIdAndUpdate.mockReturnValue({
        select: jest.fn().mockResolvedValue({
          clickCount,
          shortCode: "abc123",
        }),
      });

      await recordClick({
        linkId: "link-id",
        userId: "user-id",
        ip: null,
      });
    }

    expect(createNotification).toHaveBeenCalledTimes(3);
    expect(createNotification).toHaveBeenNthCalledWith(1, expect.objectContaining({
      eventId: "milestone:link-id:100",
      type: "MILESTONE",
      linkId: "link-id",
    }));
    expect(createNotification).toHaveBeenNthCalledWith(2, expect.objectContaining({
      eventId: "milestone:link-id:1000",
    }));
    expect(createNotification).toHaveBeenNthCalledWith(3, expect.objectContaining({
      eventId: "milestone:link-id:10000",
    }));
  });
});
