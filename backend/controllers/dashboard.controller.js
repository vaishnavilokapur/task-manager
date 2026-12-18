const { Task } = require('../models/Task');
const asyncHandler = require('../utils/asyncHandler');

const getDashboardStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [aggregated, recentTasks, upcomingDeadlines] = await Promise.all([
    Task.aggregate([
      { $match: { user: userId } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalTasks: { $sum: 1 },
                pendingTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
                },
                inProgressTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
                },
                completedTasks: {
                  $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
                },
                overdueTasks: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Completed'] },
                          { $ne: ['$deadline', null] },
                          { $lt: ['$deadline', now] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
                dueSoonTasks: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$status', 'Completed'] },
                          { $ne: ['$deadline', null] },
                          { $gte: ['$deadline', now] },
                          { $lte: ['$deadline', nextWeek] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          byPriority: [
            {
              $group: {
                _id: '$priority',
                count: { $sum: 1 },
              },
            },
          ],
          byCategory: [
            {
              $group: {
                _id: '$category',
                total: { $sum: 1 },
                completed: {
                  $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
                },
                pending: {
                  $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
                },
                inProgress: {
                  $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
                },
              },
            },
            { $sort: { total: -1, _id: 1 } },
          ],
        },
      },
    ]),
    Task.find({ user: userId }).sort({ updatedAt: -1 }).limit(5),
    Task.find({
      user: userId,
      status: { $ne: 'Completed' },
      deadline: { $ne: null, $gte: now },
    })
      .sort({ deadline: 1 })
      .limit(5),
  ]);

  const rawTotals = aggregated[0]?.totals[0] || {
    totalTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    dueSoonTasks: 0,
  };

  const completionRate =
    rawTotals.totalTasks > 0
      ? Number(((rawTotals.completedTasks / rawTotals.totalTasks) * 100).toFixed(1))
      : 0;

  const byPriority = { Low: 0, Medium: 0, High: 0 };
  for (const entry of aggregated[0]?.byPriority || []) {
    if (entry._id in byPriority) {
      byPriority[entry._id] = entry.count;
    }
  }

  const byCategory = (aggregated[0]?.byCategory || []).map((entry) => ({
    category: entry._id,
    total: entry.total,
    completed: entry.completed,
    pending: entry.pending,
    inProgress: entry.inProgress,
  }));

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalTasks: rawTotals.totalTasks,
        pendingTasks: rawTotals.pendingTasks,
        inProgressTasks: rawTotals.inProgressTasks,
        completedTasks: rawTotals.completedTasks,
        overdueTasks: rawTotals.overdueTasks,
        dueSoonTasks: rawTotals.dueSoonTasks,
        completionRate,
      },
      byPriority,
      byCategory,
      recentTasks,
      upcomingDeadlines,
    },
  });
});

module.exports = { getDashboardStats };

