export function PriorityBadge({ priority }) {
  const normalized = (priority || 'Medium').toLowerCase();
  return <span className={`badge badge-priority-${normalized}`}>{priority}</span>;
}

export function StatusBadge({ status }) {
  const slug = (status || 'Pending').toLowerCase().replace(/\s+/g, '-');
  return <span className={`badge badge-status-${slug}`}>{status}</span>;
}

export function CategoryBadge({ category }) {
  return <span className="badge badge-category">{category || 'General'}</span>;
}

