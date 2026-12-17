const { Task } = require('../models/Task');
const asyncHandler = require('../utils/asyncHandler');
const aiService = require('../services/ai/ai.service');

const generateDescription = asyncHandler(async (req, res) => {
  const result = await aiService.generateDescription(req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

const breakdownTask = asyncHandler(async (req, res) => {
  const result = await aiService.breakdownTask(req.body);
  res.status(200).json({
    success: true,
    data: result,
  });
});

const getSuggestions = asyncHandler(async (req, res) => {
  const tasks = await Task.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const completionRate =
    totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(1)) : 0;

  const result = await aiService.generateSuggestions({
    tasks,
    summary: { totalTasks, completedTasks, completionRate },
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  generateDescription,
  breakdownTask,
  getSuggestions,
};

