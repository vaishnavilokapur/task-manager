const { z } = require('zod');
const { TASK_PRIORITIES } = require('../models/Task');

const generateDescriptionSchema = z.object({
  title: z
    .string({ error: 'Task title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  category: z.string().trim().max(50).optional().default('General'),
  priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
  context: z.string().trim().max(500).optional().default(''),
});

const breakdownTaskSchema = z.object({
  title: z
    .string({ error: 'Task title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z.string().trim().max(2000).optional().default(''),
  category: z.string().trim().max(50).optional().default('General'),
  priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
});

module.exports = {
  generateDescriptionSchema,
  breakdownTaskSchema,
};

