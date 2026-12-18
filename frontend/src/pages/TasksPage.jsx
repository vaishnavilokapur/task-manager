import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Edit2,
  LayoutGrid,
  ListTodo,
  Plus,
  Table2,
  Trash2,
} from 'lucide-react';
import { tasksApi } from '../services/tasks.api';
import { getApiErrorMessage } from '../services/axiosClient';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { TASK_STATUSES, formatDeadline, isTaskOverdue } from '../utils/taskHelpers';
import { CategoryBadge, PriorityBadge } from '../components/common/Badges';
import { EmptyState } from '../components/common/EmptyState';
import { PageLoader } from '../components/common/Spinner';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskFilters } from '../components/tasks/TaskFilters';
import { TaskModal } from '../components/tasks/TaskModal';

const DEFAULT_FILTERS = {
  search: '',
  category: '',
  priority: '',
  status: '',
  overdue: '',
  sortBy: 'createdAt',
  order: 'desc',
  page: 1,
  limit: 12,
};

export function TasksPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    priority: searchParams.get('priority') || '',
    status: searchParams.get('status') || '',
    overdue: searchParams.get('overdue') || '',
    sortBy: searchParams.get('sortBy') || 'createdAt',
    order: searchParams.get('order') || 'desc',
  }));

  const debouncedSearch = useDebounce(filters.search, 300);

  const [tasks, setTasks] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('cards');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const queryPayload = useMemo(
    () => ({
      ...filters,
      search: debouncedSearch,
    }),
    [filters, debouncedSearch]
  );

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await tasksApi.list(queryPayload);
      setTasks(data.tasks || []);
      if (Array.isArray(data.categories)) {
        setAllCategories(data.categories);
      }
      setPagination(data.pagination || { total: 0, page: 1, limit: 12, totalPages: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load tasks.'));
    } finally {
      setLoading(false);
    }
  }, [queryPayload]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const discoveredCategories = useMemo(
    () =>
      Array.from(
        new Set([...allCategories, ...tasks.map((t) => t.category).filter(Boolean)])
      ),
    [allCategories, tasks]
  );

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    if ([...searchParams.keys()].length > 0) {
      setSearchParams({});
    }
  };

  const handleOpenCreate = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload) => {
    if (editingTask?._id) {
      await tasksApi.update(editingTask._id, payload);
      toast.success('Task updated successfully');
    } else {
      await tasksApi.create(payload);
      toast.success('Task created successfully');
    }
    await fetchTasks();
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await tasksApi.remove(taskId);
      setConfirmDeleteId(null);
      toast.success('Task deleted');
      await fetchTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete task'));
    }
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    try {
      const updated = await tasksApi.update(taskId, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t._id === taskId ? updated : t)));
      toast.success(`Status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update status'));
    }
  };

  const handleToggleSubtask = async (task, stepIndex) => {
    const nextSubtasks = (task.subtasks || []).map((s, idx) =>
      idx === stepIndex ? { ...s, completed: !s.completed } : s
    );
    try {
      const updated = await tasksApi.update(task._id, { subtasks: nextSubtasks });
      setTasks((prev) => prev.map((t) => (t._id === task._id ? updated : t)));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update step'));
    }
  };

  const hasFiltersApplied =
    Boolean(debouncedSearch) ||
    Boolean(filters.category) ||
    Boolean(filters.priority) ||
    Boolean(filters.status) ||
    Boolean(filters.overdue);

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>Task Management</h1>
          <p className="page-subtitle">
            {pagination.total} task{pagination.total === 1 ? '' : 's'} in your workspace
          </p>
        </div>

        <div className="page-header-actions">
          <div className="view-toggle" role="group" aria-label="Task view mode">
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'cards' ? 'active' : ''}`}
              onClick={() => setViewMode('cards')}
              aria-label="Cards view"
              title="Cards view"
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              title="Table view"
            >
              <Table2 size={16} />
            </button>
          </div>

          <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={16} />
            <span>Add Task</span>
          </button>
        </div>
      </header>

      <TaskFilters
        filters={filters}
        categories={discoveredCategories}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader message="Loading your tasks..." />
      ) : tasks.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={ListTodo}
            title={hasFiltersApplied ? 'No tasks match your filters' : 'No tasks yet'}
            description={
              hasFiltersApplied
                ? 'Try clearing your search query or adjusting the category, priority, or status filters.'
                : 'Create your first task and optionally use AI to generate descriptions and step checklists.'
            }
            action={
              hasFiltersApplied ? (
                <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                  Clear Filters
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={handleOpenCreate}>
                  <Plus size={16} /> Add Task
                </button>
              )
            }
          />
        </div>
      ) : viewMode === 'cards' ? (
        <div className="tasks-grid">
          {tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onEdit={handleOpenEdit}
              onDelete={handleDeleteTask}
              onStatusChange={handleStatusChange}
              onToggleSubtask={handleToggleSubtask}
            />
          ))}
        </div>
      ) : (
        <div className="panel table-panel">
          <div className="table-responsive">
            <table className="tasks-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Deadline</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <tr key={task._id}>
                      <td>
                        <div className="table-task-title">{task.title}</div>
                        {task.subtasks?.length > 0 && (
                          <div className="table-task-sub">
                            {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length}{' '}
                            steps done
                          </div>
                        )}
                      </td>
                      <td>
                        <CategoryBadge category={task.category} />
                      </td>
                      <td>
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${task.title}`}
                          className={`status-select status-select-${task.status
                            .toLowerCase()
                            .replace(/\s+/g, '-')}`}
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={overdue ? 'text-danger' : ''}>
                        {formatDeadline(task.deadline)}
                        {overdue ? ' (Overdue)' : ''}
                      </td>
                      <td className="text-right">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleOpenEdit(task)}
                            aria-label={`Edit ${task.title}`}
                          >
                            <Edit2 size={15} />
                          </button>
                          {confirmDeleteId === task._id ? (
                            <div className="confirm-delete-group">
                              <button
                                type="button"
                                className="btn btn-danger btn-xs"
                                onClick={() => handleDeleteTask(task._id)}
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              onClick={() => setConfirmDeleteId(task._id)}
                              aria-label={`Delete ${task.title}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="pagination-bar">
          <span className="pagination-info">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} tasks)
          </span>
          <div className="pagination-buttons">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => handleFilterChange({ page: pagination.page - 1 })}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => handleFilterChange({ page: pagination.page + 1 })}
            >
              Next
            </button>
          </div>
        </div>
      )}

      <TaskModal
        isOpen={modalOpen}
        task={editingTask}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />
    </div>
  );
}

