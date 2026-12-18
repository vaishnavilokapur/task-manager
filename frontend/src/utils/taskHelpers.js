export const TASK_CATEGORIES = ['General', 'Work', 'Personal', 'Study', 'Health', 'Finance'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];

export function formatDeadline(dateValue) {
  if (!dateValue) return 'No deadline';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'No deadline';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function toDateInputValue(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function isTaskOverdue(task) {
  if (!task?.deadline || task.status === 'Completed') return false;
  const deadline = new Date(task.deadline);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return deadline < startOfToday;
}

export function isTaskDueSoon(task) {
  if (!task?.deadline || task.status === 'Completed' || isTaskOverdue(task)) return false;
  const deadline = new Date(task.deadline);
  const now = new Date();
  const diffDays = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= 3;
}

