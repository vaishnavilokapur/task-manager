import { useEffect, useState } from 'react';
import { ListChecks, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { aiApi } from '../../services/ai.api';
import { getApiErrorMessage } from '../../services/axiosClient';
import { useToast } from '../../context/ToastContext';
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  toDateInputValue,
} from '../../utils/taskHelpers';
import { Spinner } from '../common/Spinner';

export function TaskModal({ isOpen, task, onClose, onSave }) {
  const toast = useToast();
  const isEditing = Boolean(task?._id);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'General',
    priority: 'Medium',
    status: 'Pending',
    deadline: '',
    subtasks: [],
  });
  const [newStep, setNewStep] = useState('');
  const [errors, setErrors] = useState({});
  const [aiError, setAiError] = useState('');
  const [saving, setSaving] = useState(false);
  const [aiDescLoading, setAiDescLoading] = useState(false);
  const [aiStepsLoading, setAiStepsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setAiError('');
    setNewStep('');
    if (task) {
      setForm({
        title: task.title || '',
        description: task.description || '',
        category: task.category || 'General',
        priority: task.priority || 'Medium',
        status: task.status || 'Pending',
        deadline: toDateInputValue(task.deadline),
        subtasks: Array.isArray(task.subtasks)
          ? task.subtasks.map((s) => ({
              ...(s._id ? { _id: s._id } : {}),
              title: s.title,
              completed: Boolean(s.completed),
              isAiGenerated: Boolean(s.isAiGenerated),
            }))
          : [],
      });
    } else {
      setForm({
        title: '',
        description: '',
        category: 'General',
        priority: 'Medium',
        status: 'Pending',
        deadline: '',
        subtasks: [],
      });
    }
  }, [isOpen, task]);

  if (!isOpen) return null;

  const validate = () => {
    const next = {};
    if (form.title.trim().length < 2) {
      next.title = 'Task title must be at least 2 characters';
    }
    if (form.category.trim().length < 2) {
      next.category = 'Category must be at least 2 characters';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleGenerateDescription = async () => {
    if (form.title.trim().length < 2) {
      setErrors((prev) => ({ ...prev, title: 'Enter a task title first to generate a description' }));
      return;
    }
    setAiError('');
    setAiDescLoading(true);
    try {
      const result = await aiApi.generateDescription({
        title: form.title.trim(),
        category: form.category.trim() || 'General',
        priority: form.priority,
      });
      setForm((prev) => ({ ...prev, description: result.description }));
      toast.success(`Description generated (${result.isMock ? 'Mock AI' : 'External AI'})`);
    } catch (error) {
      const msg = getApiErrorMessage(error, 'Failed to generate AI description');
      setAiError(msg);
      toast.error(msg);
    } finally {
      setAiDescLoading(false);
    }
  };

  const handleBreakdownSteps = async () => {
    if (form.title.trim().length < 2) {
      setErrors((prev) => ({ ...prev, title: 'Enter a task title first to break it down' }));
      return;
    }
    setAiError('');
    setAiStepsLoading(true);
    try {
      const result = await aiApi.breakdownTask({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim() || 'General',
        priority: form.priority,
      });
      setForm((prev) => ({
        ...prev,
        subtasks: [...prev.subtasks, ...result.steps].slice(0, 20),
      }));
      toast.success(
        `Added ${result.steps.length} actionable steps (${result.isMock ? 'Mock AI' : 'External AI'})`
      );
    } catch (error) {
      const msg = getApiErrorMessage(error, 'Failed to break down task');
      setAiError(msg);
      toast.error(msg);
    } finally {
      setAiStepsLoading(false);
    }
  };

  const handleAddStep = () => {
    const trimmed = newStep.trim();
    if (trimmed.length < 2) return;
    setForm((prev) => ({
      ...prev,
      subtasks: [...prev.subtasks, { title: trimmed, completed: false, isAiGenerated: false }],
    }));
    setNewStep('');
  };

  const handleToggleStep = (index) => {
    setForm((prev) => ({
      ...prev,
      subtasks: prev.subtasks.map((s, idx) =>
        idx === index ? { ...s, completed: !s.completed } : s
      ),
    }));
  };

  const handleRemoveStep = (index) => {
    setForm((prev) => ({
      ...prev,
      subtasks: prev.subtasks.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        priority: form.priority,
        status: form.status,
        deadline: form.deadline ? new Date(`${form.deadline}T23:59:59`).toISOString() : null,
        subtasks: form.subtasks,
      });
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save task'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="task-modal-title">{isEditing ? 'Edit Task' : 'Create New Task'}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="modal-body">
          {aiError && (
            <div className="alert alert-error" role="alert">
              {aiError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="task-title">Task Title *</label>
            <input
              id="task-title"
              type="text"
              placeholder="e.g., Prepare API documentation and tests"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              className={errors.title ? 'input-error' : ''}
            />
            {errors.title && <span className="field-error">{errors.title}</span>}
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label htmlFor="task-category">Category</label>
              <input
                id="task-category"
                list="task-category-options"
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className={errors.category ? 'input-error' : ''}
              />
              <datalist id="task-category-options">
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              {errors.category && <span className="field-error">{errors.category}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                value={form.status}
                onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="task-deadline">Deadline</label>
            <div className="deadline-input-row">
              <input
                id="task-deadline"
                type="date"
                value={form.deadline}
                onChange={(e) => setForm((prev) => ({ ...prev, deadline: e.target.value }))}
              />
              {form.deadline && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setForm((prev) => ({ ...prev, deadline: '' }))}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="form-group">
            <div className="label-with-action">
              <label htmlFor="task-description">Description</label>
              <button
                type="button"
                className="btn btn-ai btn-sm"
                onClick={handleGenerateDescription}
                disabled={aiDescLoading}
              >
                {aiDescLoading ? <Spinner size={14} /> : <Sparkles size={14} />}
                <span>{aiDescLoading ? 'Generating...' : 'AI Generate Description'}</span>
              </button>
            </div>
            <textarea
              id="task-description"
              rows={4}
              placeholder="Add details, context, or use AI to draft a structured description..."
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <div className="label-with-action">
              <label>
                <ListChecks size={15} className="inline-icon" /> Actionable Steps (
                {form.subtasks.length})
              </label>
              <button
                type="button"
                className="btn btn-ai btn-sm"
                onClick={handleBreakdownSteps}
                disabled={aiStepsLoading}
              >
                {aiStepsLoading ? <Spinner size={14} /> : <Sparkles size={14} />}
                <span>{aiStepsLoading ? 'Breaking down...' : 'AI Break Into Steps'}</span>
              </button>
            </div>

            <div className="step-add-row">
              <input
                type="text"
                placeholder="Add a step manually..."
                value={newStep}
                onChange={(e) => setNewStep(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddStep();
                  }
                }}
              />
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddStep}>
                <Plus size={15} /> Add
              </button>
            </div>

            {form.subtasks.length > 0 && (
              <ul className="modal-steps-list">
                {form.subtasks.map((step, index) => (
                  <li key={step._id || `${index}-${step.title}`} className="modal-step-item">
                    <label className="step-check">
                      <input
                        type="checkbox"
                        checked={step.completed}
                        onChange={() => handleToggleStep(index)}
                      />
                      <span className={step.completed ? 'step-done' : ''}>{step.title}</span>
                    </label>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => handleRemoveStep(index)}
                      aria-label="Remove step"
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? (
                <>
                  <Spinner size={16} />
                  <span>Saving...</span>
                </>
              ) : isEditing ? (
                'Save Changes'
              ) : (
                'Create Task'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

