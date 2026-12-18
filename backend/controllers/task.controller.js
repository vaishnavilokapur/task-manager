const { Task } = require('../models/Task');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildTaskFilter(userId, query) {
  const filter = { user: userId };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.priority) {
    filter.priority = query.priority;
  }

  if (query.category) {
    filter.category = new RegExp(`^${escapeRegex(query.category)}$`, 'i');
  }

  if (query.search) {
    const searchRegex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: searchRegex },
      { description: searchRegex },
      { category: searchRegex },
    ];
  }

  const now = new Date();
  if (query.overdue === true) {
    filter.$and = filter.$and || [];
    if (query.status) {
      filter.$and.push({ status: query.status });
    }
    filter.$and.push({ status: { $ne: 'Completed' } });
    delete filter.status;
    filter.deadline = { $ne: null, $lt: now };
  } else if (query.overdue === false) {
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { deadline: null },
        { deadline: { $gte: now } },
        { status: 'Completed' },
      ],
    });
  }

  if (query.dueFrom || query.dueTo) {
    filter.deadline = filter.deadline || {};
    if (query.dueFrom) {
      filter.deadline.$gte = query.dueFrom;
    }
    if (query.dueTo) {
      filter.deadline.$lte = query.dueTo;
    }
  }

  return filter;
}

const createTask = asyncHandler(async (req, res) => {
  const task = await Task.create({
    ...req.body,
    user: req.user._id,
  });

  res.status(201).json({
    success: true,
    message: 'Task created successfully',
    data: { task },
  });
});

const getTasks = asyncHandler(async (req, res) => {
  const query = req.validated.query;
  const filter = buildTaskFilter(req.user._id, query);
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  let tasks;
  let total;

  if (query.sortBy === 'priority') {
    const [result] = await Task.aggregate([
      { $match: filter },
      {
        $addFields: {
          priorityWeight: {
            $switch: {
              branches: [
                { case: { $eq: ['$priority', 'High'] }, then: 3 },
                { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
                { case: { $eq: ['$priority', 'Low'] }, then: 1 },
              ],
              default: 0,
            },
          },
        },
      },
      {
        $facet: {
          items: [
            { $sort: { priorityWeight: sortDirection, createdAt: -1 } },
            { $skip: skip },
            { $limit: query.limit },
            { $project: { priorityWeight: 0, __v: 0 } },
          ],
          meta: [{ $count: 'total' }],
        },
      },
    ]);

    tasks = result.items;
    total = result.meta[0]?.total || 0;
  } else if (query.sortBy === 'deadline') {
    const [result] = await Task.aggregate([
      { $match: filter },
      {
        $addFields: {
          missingDeadline: { $cond: [{ $eq: ['$deadline', null] }, 1, 0] },
        },
      },
      {
        $facet: {
          items: [
            { $sort: { missingDeadline: 1, deadline: sortDirection, createdAt: -1 } },
            { $skip: skip },
            { $limit: query.limit },
            { $project: { missingDeadline: 0, __v: 0 } },
          ],
          meta: [{ $count: 'total' }],
        },
      },
    ]);

    tasks = result.items;
    total = result.meta[0]?.total || 0;
  } else {
    const sortSpec = { [query.sortBy]: sortDirection, _id: -1 };
    [tasks, total] = await Promise.all([
      Task.find(filter).sort(sortSpec).skip(skip).limit(query.limit),
      Task.countDocuments(filter),
    ]);
  }

  const categories = await Task.distinct('category', { user: req.user._id });

  res.status(200).json({
    success: true,
    data: {
      tasks,
      categories,
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(total / query.limit) || 0,
      },
    },
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const task = await Task.findOne({ _id: id, user: req.user._id });

  if (!task) {
    throw new ApiError(404, 'Task not found', 'TASK_NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;

  const task = await Task.findOneAndUpdate(
    { _id: id, user: req.user._id },
    { $set: req.body },
    { returnDocument: 'after', runValidators: true }
  );

  if (!task) {
    throw new ApiError(404, 'Task not found', 'TASK_NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    message: 'Task updated successfully',
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const task = await Task.findOneAndDelete({ _id: id, user: req.user._id });

  if (!task) {
    throw new ApiError(404, 'Task not found', 'TASK_NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
    data: { deletedTaskId: task._id },
  });
});

module.exports = {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
};
