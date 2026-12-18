const { z } = require('zod');
const { TASK_PRIORITIES, TASK_STATUSES } = require('../models/Task');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const taskIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid task ID format'),
});

const deadlineSchema = z
  .union([z.string(), z.date(), z.null()])
  .optional()
  .transform((val, ctx) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    const date = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({
        code: 'custom',
        message: 'Deadline must be a valid date',
      });
      return z.NEVER;
    }
    return date;
  });

const subtaskInputSchema = z.object({
  _id: z.string().optional(),
  title: z
    .string({ error: 'Step title is required' })
    .trim()
    .min(2, 'Step title must be at least 2 characters')
    .max(200, 'Step title cannot exceed 200 characters'),
  completed: z.boolean().optional().default(false),
  isAiGenerated: z.boolean().optional().default(false),
});

const createTaskSchema = z.object({
  title: z
    .string({ error: 'Task title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string()
    .trim()
    .max(2000, 'Description cannot exceed 2000 characters')
    .optional()
    .default(''),
  category: z
    .string()
    .trim()
    .min(2, 'Category must be at least 2 characters')
    .max(50, 'Category cannot exceed 50 characters')
    .optional()
    .default('General'),
  priority: z
    .enum(TASK_PRIORITIES, {
      error: `Priority must be one of: ${TASK_PRIORITIES.join(', ')}`,
    })
    .optional()
    .default('Medium'),
  status: z
    .enum(TASK_STATUSES, {
      error: `Status must be one of: ${TASK_STATUSES.join(', ')}`,
    })
    .optional()
    .default('Pending'),
  deadline: deadlineSchema,
  subtasks: z.array(subtaskInputSchema).max(20, 'Maximum 20 steps allowed').optional().default([]),
});

const updateTaskSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Title must be at least 2 characters')
      .max(150, 'Title cannot exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
    category: z
      .string()
      .trim()
      .min(2, 'Category must be at least 2 characters')
      .max(50, 'Category cannot exceed 50 characters')
      .optional(),
    priority: z
      .enum(TASK_PRIORITIES, {
        error: `Priority must be one of: ${TASK_PRIORITIES.join(', ')}`,
      })
      .optional(),
    status: z
      .enum(TASK_STATUSES, {
        error: `Status must be one of: ${TASK_STATUSES.join(', ')}`,
      })
      .optional(),
    deadline: deadlineSchema,
    subtasks: z.array(subtaskInputSchema).max(20, 'Maximum 20 steps allowed').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the task',
  });

const optionalDateQuerySchema = z
  .string()
  .optional()
  .transform((val, ctx) => {
    if (!val) return undefined;
    const date = new Date(val);
    if (Number.isNaN(date.getTime())) {
      ctx.addIssue({
        code: 'custom',
        message: 'Invalid date filter value',
      });
      return z.NEVER;
    }
    return date;
  });

const listTasksQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z
    .enum(TASK_STATUSES, {
      error: `Status filter must be one of: ${TASK_STATUSES.join(', ')}`,
    })
    .optional(),
  priority: z
    .enum(TASK_PRIORITIES, {
      error: `Priority filter must be one of: ${TASK_PRIORITIES.join(', ')}`,
    })
    .optional(),
  category: z.string().trim().max(50).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  dueFrom: optionalDateQuerySchema,
  dueTo: optionalDateQuerySchema,
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'deadline', 'priority', 'status', 'title'])
    .optional()
    .default('createdAt'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

module.exports = {
  taskIdParamSchema,
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
};

