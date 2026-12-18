import { RotateCcw, Search } from 'lucide-react';
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES } from '../../utils/taskHelpers';

export function TaskFilters({ filters, categories, onChange, onReset }) {
  const categoryOptions = Array.from(new Set([...TASK_CATEGORIES, ...(categories || [])]));

  const hasActiveFilters =
    Boolean(filters.search) ||
    Boolean(filters.category) ||
    Boolean(filters.priority) ||
    Boolean(filters.status) ||
    Boolean(filters.overdue) ||
    filters.sortBy !== 'createdAt' ||
    filters.order !== 'desc';

  const sortValue = `${filters.sortBy}:${filters.order}`;

  const handleSortChange = (value) => {
    const [sortBy, order] = value.split(':');
    onChange({ sortBy, order, page: 1 });
  };

  return (
    <section className="filters-bar" aria-label="Search and filter tasks">
      <div className="filter-search">
        <Search size={16} className="input-icon" />
        <input
          type="search"
          aria-label="Search tasks by title"
          placeholder="Search tasks by title or description..."
          value={filters.search}
          onChange={(e) => onChange({ search: e.target.value, page: 1 })}
        />
      </div>

      <div className="filter-controls">
        <select
          aria-label="Filter by category"
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value, page: 1 })}
        >
          <option value="">All Categories</option>
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => onChange({ priority: e.target.value, page: 1 })}
        >
          <option value="">All Priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p} Priority
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => onChange({ status: e.target.value, page: 1 })}
        >
          <option value="">All Statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort tasks"
          value={sortValue}
          onChange={(e) => handleSortChange(e.target.value)}
        >
          <option value="createdAt:desc">Newest Created</option>
          <option value="createdAt:asc">Oldest Created</option>
          <option value="deadline:asc">Deadline (Earliest)</option>
          <option value="deadline:desc">Deadline (Latest)</option>
          <option value="priority:desc">Priority (High → Low)</option>
          <option value="title:asc">Title (A → Z)</option>
        </select>

        <label className="overdue-toggle">
          <input
            type="checkbox"
            checked={filters.overdue === 'true'}
            onChange={(e) =>
              onChange({ overdue: e.target.checked ? 'true' : '', page: 1 })
            }
          />
          <span>Overdue only</span>
        </label>

        {hasActiveFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
        )}
      </div>
    </section>
  );
}

