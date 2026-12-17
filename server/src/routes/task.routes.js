const express = require('express');
const taskController = require('../controllers/task.controller');
const authenticate = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
  taskIdParamSchema,
  createTaskSchema,
  updateTaskSchema,
  listTasksQuerySchema,
} = require('../validators/task.validator');

const router = express.Router();

router.use(authenticate);

router.post('/', validate({ body: createTaskSchema }), taskController.createTask);
router.get('/', validate({ query: listTasksQuerySchema }), taskController.getTasks);
router.get('/:id', validate({ params: taskIdParamSchema }), taskController.getTaskById);
router.put(
  '/:id',
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  taskController.updateTask
);
router.patch(
  '/:id',
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  taskController.updateTask
);
router.delete('/:id', validate({ params: taskIdParamSchema }), taskController.deleteTask);

module.exports = router;

