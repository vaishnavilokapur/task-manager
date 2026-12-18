const express = require('express');
const { rateLimit } = require('express-rate-limit');
const aiController = require('../controllers/ai.controller');
const authenticate = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { generateDescriptionSchema, breakdownTaskSchema } = require('../validators/ai.validator');
const { env } = require('../config/env');

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 1000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many AI requests. Please wait a moment before trying again.',
    },
  },
});

router.use(authenticate, aiLimiter);

router.post(
  '/generate-description',
  validate({ body: generateDescriptionSchema }),
  aiController.generateDescription
);
router.post(
  '/breakdown-task',
  validate({ body: breakdownTaskSchema }),
  aiController.breakdownTask
);
router.get('/suggestions', aiController.getSuggestions);

module.exports = router;

