import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  ListTodo,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { dashboardApi } from '../services/dashboard.api';
import { aiApi } from '../services/ai.api';
import { tasksApi } from '../services/tasks.api';
import { getApiErrorMessage } from '../services/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDeadline, isTaskOverdue } from '../utils/taskHelpers';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/common/Badges';
import { EmptyState } from '../components/common/EmptyState';
import { PageLoader, Spinner } from '../components/common/Spinner';
import { TaskModal } from '../components/tasks/TaskModal';

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiRefreshing, setAiRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [statsRes, aiRes] = await Promise.all([
        dashboardApi.getStats(),
        aiApi.getSuggestions(),
      ]);
      setStats(statsRes);
      setAiData(aiRes);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefreshSuggestions = async () => {
    setAiRefreshing(true);
    try {
      const aiRes = await aiApi.getSuggestions();
      setAiData(aiRes);
      toast.success('AI suggestions refreshed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not refresh AI suggestions'));
    } finally {
      setAiRefreshing(false);
    }
  };

  const handleCreateTask = async (payload) => {
    await tasksApi.create(payload);
    toast.success('Task created');
    await loadDashboard();
  };

  const handleSuggestionAction = (suggestion) => {
    if (suggestion.filterPreset) {
      const params = new URLSearchParams();
      Object.entries(suggestion.filterPreset).forEach(([k, v]) => {
        params.set(k, String(v));
      });
      navigate(`/tasks?${params.toString()}`);
      return;
    }

    if (suggestion.type === 'ai' || suggestion.type === 'breakdown') {
      navigate('/ai-assistant', { state: { taskId: suggestion.relatedTaskId } });
      return;
    }

    if (suggestion.type === 'onboarding') {
      setIsModalOpen(true);
      return;
    }

    navigate('/tasks');
  };

  if (loading) {
    return <PageLoader message="Loading your dashboard..." />;
  }

  const summary = stats?.summary || {
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
    dueSoonTasks: 0,
    completionRate: 0,
  };
  const byPriority = stats?.byPriority || { High: 0, Medium: 0, Low: 0 };
  const recentTasks = stats?.recentTasks || [];

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>Welcome back, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="page-subtitle">
            Here is your live task progress, deadlines, and AI productivity guidance.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/ai-assistant" className="btn btn-secondary">
            <Sparkles size={16} />
            <span>AI Assistant</span>
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={16} />
            <span>New Task</span>
          </button>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="stats-grid" aria-label="Task statistics">
        <div className="stat-card">
          <div className="stat-icon stat-icon-indigo">
            <Layers size={20} />
          </div>
          <div>
            <span className="stat-label">Total Tasks</span>
            <strong className="stat-value">{summary.totalTasks}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-emerald">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span className="stat-label">Completed</span>
            <strong className="stat-value">{summary.completedTasks}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <Clock size={20} />
          </div>
          <div>
            <span className="stat-label">In Progress</span>
            <strong className="stat-value">{summary.inProgressTasks}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-amber">
            <ListTodo size={20} />
          </div>
          <div>
            <span className="stat-label">Pending</span>
            <strong className="stat-value">{summary.pendingTasks}</strong>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-rose">
            <AlertTriangle size={20} />
          </div>
          <div>
            <span className="stat-label">Overdue</span>
            <strong className="stat-value">{summary.overdueTasks}</strong>
          </div>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Completion Progress</h2>
              <p className="panel-subtitle">Overall task completion &amp; priority distribution</p>
            </div>
            <span className="completion-pill">{summary.completionRate}%</span>
          </div>

          <div className="progress-track" aria-label={`Completion rate ${summary.completionRate}%`}>
            <div
              className="progress-fill"
              style={{ width: `${Math.min(100, Math.max(0, summary.completionRate))}%` }}
            />
          </div>

          <div className="progress-caption">
            <span>
              {summary.completedTasks} of {summary.totalTasks} tasks completed
            </span>
            <span>{summary.dueSoonTasks} due within 7 days</span>
          </div>

          <div className="priority-breakdown">
            <h3>Tasks by Priority</h3>
            {['High', 'Medium', 'Low'].map((level) => {
              const count = byPriority[level] || 0;
              const pct =
                summary.totalTasks > 0 ? Math.round((count / summary.totalTasks) * 100) : 0;
              return (
                <div key={level} className="breakdown-row">
                  <div className="breakdown-label">
                    <PriorityBadge priority={level} />
                    <span>
                      {count} task{count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="breakdown-track">
                    <div
                      className={`breakdown-fill breakdown-${level.toLowerCase()}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel panel-ai">
          <div className="panel-header">
            <div className="ai-heading">
              <Sparkles size={18} className="ai-sparkle-icon" />
              <div>
                <h2>AI Suggestions</h2>
                <p className="panel-subtitle">
                  {aiData?.providerLabel ||
                    (aiData?.provider === 'external'
                      ? 'External AI API'
                      : 'Mock AI (Rule-based Engine)')}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRefreshSuggestions}
              disabled={aiRefreshing}
            >
              {aiRefreshing ? <Spinner size={14} /> : <RefreshCw size={14} />}
              <span>Refresh</span>
            </button>
          </div>

          {aiData?.focusTip && (
            <div className="focus-tip-box">
              <strong>Daily Focus Tip:</strong> {aiData.focusTip}
            </div>
          )}

          {aiData?.recommendedTasks?.length > 0 && (
            <div className="focus-next-box">
              <div className="focus-next-heading">Top Pending Tasks to Focus On</div>
              <ul className="focus-next-list">
                {aiData.recommendedTasks.map((rec) => (
                  <li key={rec._id} className="focus-next-item">
                    <div>
                      <span className="focus-next-title">{rec.title}</span>
                      <span className="focus-next-reason">{rec.reason}</span>
                    </div>
                    <PriorityBadge priority={rec.priority} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="suggestions-list">
            {(aiData?.suggestions || []).map((item) => (
              <div key={item.id} className={`suggestion-item suggestion-${item.type}`}>
                <div className="suggestion-copy">
                  <h4>{item.title}</h4>
                  <p>{item.reason}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => handleSuggestionAction(item)}
                >
                  <span>{item.actionLabel || 'Open'}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Recent Tasks</h2>
            <p className="panel-subtitle">Your most recently updated tasks</p>
          </div>
          <Link to="/tasks" className="btn btn-ghost btn-sm">
            <span>View all tasks</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {recentTasks.length === 0 ? (
          <EmptyState
            icon={ListTodo}
            title="No tasks created yet"
            description="Add your first task to start tracking progress and receiving AI recommendations."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setIsModalOpen(true)}
              >
                <Plus size={16} /> Create First Task
              </button>
            }
          />
        ) : (
          <div className="recent-tasks-list">
            {recentTasks.map((task) => {
              const overdue = isTaskOverdue(task);
              return (
                <div key={task._id} className="recent-task-row">
                  <div className="recent-task-info">
                    <div className="recent-task-title">{task.title}</div>
                    <div className="recent-task-meta">
                      <CategoryBadge category={task.category} />
                      <span className={overdue ? 'text-danger' : 'text-muted'}>
                        Due: {formatDeadline(task.deadline)}
                      </span>
                    </div>
                  </div>
                  <div className="recent-task-badges">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <TaskModal
        isOpen={isModalOpen}
        task={null}
        onClose={() => setIsModalOpen(false)}
        onSave={handleCreateTask}
      />
    </div>
  );
}

