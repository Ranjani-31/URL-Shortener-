
const mongoose = require("mongoose");
const ClickEvent = require("../models/clickEvent.schema");
const Url = require("../models/url.schema");

exports.dashboardAnalytics = async (userId) => {
  try {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const now = new Date();
    const sevenDaysAgo = new Date(
      now.getTime() - 7 * 24 * 60 * 60 * 1000
    );

    // Execute independent aggregations concurrently
    const [urlData, dailyClicks] = await Promise.all([
      Url.aggregate([
        { $match: { userId: userObjectId } },
        {
          $facet: {
            totalClicks: [
              {
                $group: {
                  _id: null,
                  total: { $sum: "$clickCount" }
                }
              }
            ],

            totalLinks: [
              { $count: "total" }
            ],

            activeLinks: [
              { $match: { isActive: true } },
              { $count: "total" }
            ],

            inactiveLinks: [
              { $match: { isActive: false } },
              { $count: "total" }
            ],

            recentLinks: [
              { $sort: { createdAt: -1 } },
              { $limit: 7 },
              {
                $project: {
                  shortCode: 1,
                  originalUrl: 1,
                  clickCount: 1,
                  isActive: 1,
                  createdAt: 1
                }
              }
            ],

            topPerformingLinks: [
              { $sort: { clickCount: -1 } },
              { $limit: 3 },
              {
                $project: {
                  shortCode: 1,
                  originalUrl: 1,
                  clickCount: 1,
                  isActive: 1
                }
              }
            ]
          }
        }
      ]),

      ClickEvent.aggregate([
        {
          $match: {
            userId: userObjectId,
            createdAt: {
              $gte: sevenDaysAgo,
              
            }
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "UTC"
              }
            },
            clicks: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: "$_id",
            clicks: 1
          }
        }
      ])
    ]);

    const stats = urlData[0];
    return {
      data: {
        totalLinks: stats.totalLinks[0]?.total ?? 0,
        totalClicks: stats.totalClicks[0]?.total ?? 0,
        activeLinks: stats.activeLinks[0]?.total ?? 0,
        inactiveLinks: stats.inactiveLinks[0]?.total ?? 0,
        recentLinks: stats.recentLinks,
        topPerformingLinks: stats.topPerformingLinks,
        dailyClicks
      },
    };
  } catch (error) {
    throw new Error(error);
  }
};
