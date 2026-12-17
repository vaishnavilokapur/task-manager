import { useState } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, Edit2, Trash2 } from 'lucide-react';
import {
  TASK_STATUSES,
  formatDeadline,
  isTaskDueSoon,
  isTaskOverdue,
} from '../../utils/taskHelpers';
import { CategoryBadge, PriorityBadge } from '../common/Badges';

export function TaskCard({ task, onEdit, onDelete, onStatusChange, onToggleSubtask }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [busy, setBusy] = useState(false);

  const overdue = isTaskOverdue(task);
  const dueSoon = isTaskDueSoon(task);
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSteps = subtasks.filter((s) => s.completed).length;

  const handleStatusChange = async (nextStatus) => {
    if (nextStatus === task.status) return;
    setBusy(true);
    try {
      await onStatusChange(task._id, nextStatus);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await onDelete(task._id);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <article className={`task-card ${task.status === 'Completed' ? 'task-card-completed' : ''}`}>
      <div className="task-card-top">
        <div className="task-badges">
          <PriorityBadge priority={task.priority} />
          <CategoryBadge category={task.category} />
          {overdue && <span className="badge badge-overdue">Overdue</span>}
          {!overdue && dueSoon && <span className="badge badge-duesoon">Due soon</span>}
        </div>

        <div className="task-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => onEdit(task)}
            aria-label={`Edit ${task.title}`}
            title="Edit task"
          >
            <Edit2 size={16} />
          </button>

          {confirmDelete ? (
            <div className="confirm-delete-group">
              <button
                type="button"
                className="btn btn-danger btn-xs"
                onClick={handleDelete}
                disabled={busy}
              >
                Confirm
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              onClick={() => setConfirmDelete(true)}
              aria-label={`Delete ${task.title}`}
              title="Delete task"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      <h3 className="task-title">{task.title}</h3>

      {task.description ? (
        <p className="task-description">{task.description}</p>
      ) : (
        <p className="task-description task-description-empty">No description added.</p>
      )}

      {subtasks.length > 0 && (
        <div className="subtasks-box">
          <button
            type="button"
            className="subtasks-toggle"
            onClick={() => setShowSteps((prev) => !prev)}
          >
            <span className="subtasks-summary">
              <CheckCircle2 size={14} />
              <span>
                Steps: {completedSteps}/{subtasks.length}
              </span>
            </span>
            {showSteps ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showSteps && (
            <ul className="card-steps-list">
              {subtasks.map((step, idx) => (
                <li key={step._id || idx}>
                  <label className="step-check">
                    <input
                      type="checkbox"
                      checked={Boolean(step.completed)}
                      onChange={() => onToggleSubtask(task, idx)}
                    />
                    <span className={step.completed ? 'step-done' : ''}>{step.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="task-card-footer">
        <div className={`task-deadline ${overdue ? 'task-deadline-overdue' : ''}`}>
          <Calendar size={14} />
          <span>{formatDeadline(task.deadline)}</span>
        </div>

        <select
          aria-label={`Update status for ${task.title}`}
          className={`status-select status-select-${task.status.toLowerCase().replace(/\s+/g, '-')}`}
          value={task.status}
          disabled={busy}
          onChange={(e) => handleStatusChange(e.target.value)}
        >
          {TASK_STATUSES.map((statusOption) => (
            <option key={statusOption} value={statusOption}>
              {statusOption}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

