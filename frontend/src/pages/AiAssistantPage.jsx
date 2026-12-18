import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { aiApi } from '../services/ai.api';
import { tasksApi } from '../services/tasks.api';
import { getApiErrorMessage } from '../services/axiosClient';
import { useToast } from '../context/ToastContext';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../utils/taskHelpers';
import { Spinner } from '../components/common/Spinner';

export function AiAssistantPage() {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [existingTasks, setExistingTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(location.state?.taskId || '');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Work');
  const [priority, setPriority] = useState('Medium');
  const [context, setContext] = useState('');

  const [generatedDescription, setGeneratedDescription] = useState('');
  const [generatedSteps, setGeneratedSteps] = useState([]);
  const [providerInfo, setProviderInfo] = useState(null);

  const [suggestionsData, setSuggestionsData] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);

  const [generatingDesc, setGeneratingDesc] = useState(false);
  const [generatingSteps, setGeneratingSteps] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [formError, setFormError] = useState('');

  const loadWorkspaceContext = useCallback(async () => {
    setLoadingSuggestions(true);
    try {
      const [tasksRes, suggestionsRes] = await Promise.all([
        tasksApi.list({ limit: 50, sortBy: 'createdAt', order: 'desc' }),
        aiApi.getSuggestions(),
      ]);
      const loadedTasks = tasksRes.tasks || [];
      setExistingTasks(loadedTasks);
      setSuggestionsData(suggestionsRes);

      if (location.state?.taskId) {
        const match = loadedTasks.find((t) => t._id === location.state.taskId);
        if (match) {
          setTitle(match.title);
          setCategory(match.category || 'General');
          setPriority(match.priority || 'Medium');
          setGeneratedDescription(match.description || '');
          setGeneratedSteps(match.subtasks || []);
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load AI workspace'));
    } finally {
      setLoadingSuggestions(false);
    }
  }, [location.state?.taskId, toast]);

  useEffect(() => {
    loadWorkspaceContext();
  }, [loadWorkspaceContext]);

  const handleSelectExistingTask = (taskId) => {
    setSelectedTaskId(taskId);
    setFormError('');
    if (!taskId) {
      return;
    }
    const task = existingTasks.find((t) => t._id === taskId);
    if (task) {
      setTitle(task.title);
      setCategory(task.category || 'General');
      setPriority(task.priority || 'Medium');
      setGeneratedDescription(task.description || '');
      setGeneratedSteps(task.subtasks || []);
    }
  };

  const ensureTitle = () => {
    if (title.trim().length < 2) {
      setFormError('Please enter a task title (at least 2 characters).');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleGenerateDescription = async () => {
    if (!ensureTitle()) return;
    setGeneratingDesc(true);
    try {
      const res = await aiApi.generateDescription({
        title: title.trim(),
        category,
        priority,
        context: context.trim(),
      });
      setGeneratedDescription(res.description);
      setProviderInfo({
        provider: res.provider,
        label: res.providerLabel,
        fallbackUsed: res.fallbackUsed,
      });
      toast.success('Task description generated');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to generate description');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setGeneratingDesc(false);
    }
  };

  const handleGenerateSteps = async () => {
    if (!ensureTitle()) return;
    setGeneratingSteps(true);
    try {
      const res = await aiApi.breakdownTask({
        title: title.trim(),
        description: generatedDescription.trim(),
        category,
        priority,
      });
      setGeneratedSteps(res.steps || []);
      setProviderInfo({
        provider: res.provider,
        label: res.providerLabel,
        fallbackUsed: res.fallbackUsed,
      });
      toast.success(`Generated ${res.steps?.length || 0} actionable steps`);
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to break down task');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setGeneratingSteps(false);
    }
  };

  const handleGenerateBoth = async () => {
    if (!ensureTitle()) return;
    setGeneratingDesc(true);
    setGeneratingSteps(true);
    try {
      const descRes = await aiApi.generateDescription({
        title: title.trim(),
        category,
        priority,
        context: context.trim(),
      });
      setGeneratedDescription(descRes.description);

      const breakRes = await aiApi.breakdownTask({
        title: title.trim(),
        description: descRes.description,
        category,
        priority,
      });
      setGeneratedSteps(breakRes.steps || []);
      setProviderInfo({
        provider: breakRes.provider,
        label: breakRes.providerLabel,
        fallbackUsed: breakRes.fallbackUsed,
      });
      toast.success('Generated description and actionable steps');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'AI generation failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setGeneratingDesc(false);
      setGeneratingSteps(false);
    }
  };

  const handleSaveToTasks = async () => {
    if (!ensureTitle()) return;
    setSavingTask(true);
    try {
      const payload = {
        title: title.trim(),
        description: generatedDescription.trim(),
        category,
        priority,
        subtasks: generatedSteps,
      };

      if (selectedTaskId) {
        await tasksApi.update(selectedTaskId, payload);
        toast.success('Updated existing task with AI plan');
      } else {
        await tasksApi.create({ ...payload, status: 'Pending' });
        toast.success('Saved new task with AI plan');
      }

      const [tasksRes, suggestionsRes] = await Promise.all([
        tasksApi.list({ limit: 50, sortBy: 'createdAt', order: 'desc' }),
        aiApi.getSuggestions(),
      ]);
      setExistingTasks(tasksRes.tasks || []);
      setSuggestionsData(suggestionsRes);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save task'));
    } finally {
      setSavingTask(false);
    }
  };

  const handleRefreshSuggestions = async () => {
    setLoadingSuggestions(true);
    try {
      const res = await aiApi.getSuggestions();
      setSuggestionsData(res);
      toast.success('Suggestions updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to refresh suggestions'));
    } finally {
      setLoadingSuggestions(false);
    }
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>AI Productivity Assistant</h1>
          <p className="page-subtitle">
            Generate structured task descriptions, break large goals into steps, and get live coaching.
          </p>
        </div>
      </header>

      <div className="ai-workspace-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Description &amp; Task Breakdown Studio</h2>
              <p className="panel-subtitle">
                Draft a new task or select an existing task to enrich with AI.
              </p>
            </div>
            {providerInfo && (
              <span className="badge badge-category">
                {providerInfo.label ||
                  (providerInfo.provider === 'external'
                    ? 'External AI API'
                    : 'Mock AI (Deterministic Engine)')}
              </span>
            )}
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          <div className="ai-form">
            <div className="form-group">
              <label htmlFor="ai-existing-task">Apply to existing task (optional)</label>
              <select
                id="ai-existing-task"
                value={selectedTaskId}
                onChange={(e) => handleSelectExistingTask(e.target.value)}
              >
                <option value="">+ Create as a brand-new task</option>
                {existingTasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.title} ({t.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="ai-title">Task Title *</label>
              <input
                id="ai-title"
                type="text"
                placeholder="e.g., Launch customer onboarding workflow"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="ai-category">Category</label>
                <select
                  id="ai-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="ai-priority">Priority</label>
                <select
                  id="ai-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="ai-context">Additional Context (optional)</label>
              <input
                id="ai-context"
                type="text"
                placeholder="e.g., Target completion by Friday, requires unit tests"
                value={context}
                onChange={(e) => setContext(e.target.value)}
              />
            </div>

            <div className="ai-action-row">
              <button
                type="button"
                className="btn btn-ai"
                onClick={handleGenerateBoth}
                disabled={generatingDesc || generatingSteps}
              >
                {generatingDesc || generatingSteps ? <Spinner size={15} /> : <Wand2 size={15} />}
                <span>Generate Full Plan</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleGenerateDescription}
                disabled={generatingDesc}
              >
                {generatingDesc ? <Spinner size={15} /> : <Sparkles size={15} />}
                <span>Description Only</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleGenerateSteps}
                disabled={generatingSteps}
              >
                {generatingSteps ? <Spinner size={15} /> : <ListChecks size={15} />}
                <span>Break Into Steps</span>
              </button>
            </div>

            <div className="form-group">
              <label htmlFor="ai-output-desc">Generated Description (editable)</label>
              <textarea
                id="ai-output-desc"
                rows={5}
                placeholder="Generated description will appear here..."
                value={generatedDescription}
                onChange={(e) => setGeneratedDescription(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Generated Actionable Steps ({generatedSteps.length})</label>
              {generatedSteps.length === 0 ? (
                <div className="ai-empty-steps">
                  Click &ldquo;Break Into Steps&rdquo; or &ldquo;Generate Full Plan&rdquo; to decompose
                  your task into smaller steps.
                </div>
              ) : (
                <ul className="ai-steps-preview">
                  {generatedSteps.map((step, index) => (
                    <li key={step._id || `${index}-${step.title}`}>
                      <CheckCircle2 size={16} className="step-bullet-icon" />
                      <span>{step.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="ai-save-bar">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveToTasks}
                disabled={savingTask || !title.trim()}
              >
                {savingTask ? (
                  <>
                    <Spinner size={15} />
                    <span>Saving...</span>
                  </>
                ) : selectedTaskId ? (
                  <>
                    <Save size={15} />
                    <span>Update Selected Task</span>
                  </>
                ) : (
                  <>
                    <Plus size={15} />
                    <span>Save as New Task</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => navigate('/tasks')}
              >
                <span>Go to Tasks</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </section>

        <section className="panel panel-ai">
          <div className="panel-header">
            <div className="ai-heading">
              <Sparkles size={18} className="ai-sparkle-icon" />
              <div>
                <h2>Live AI Suggestions</h2>
                <p className="panel-subtitle">
                  {suggestionsData?.providerLabel || 'Analyzed from your task backlog'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRefreshSuggestions}
              disabled={loadingSuggestions}
            >
              {loadingSuggestions ? <Spinner size={14} /> : <RefreshCw size={14} />}
              <span>Refresh</span>
            </button>
          </div>

          {loadingSuggestions ? (
            <div className="inline-loading">
              <Spinner size={20} />
              <span>Analyzing your tasks...</span>
            </div>
          ) : (
            <>
              {suggestionsData?.focusTip && (
                <div className="focus-tip-box">
                  <strong>Recommended Focus:</strong> {suggestionsData.focusTip}
                </div>
              )}

              <div className="suggestions-list">
                {(suggestionsData?.suggestions || []).map((item) => (
                  <div key={item.id} className={`suggestion-item suggestion-${item.type}`}>
                    <div className="suggestion-copy">
                      <h4>{item.title}</h4>
                      <p>{item.reason}</p>
                    </div>
                    {item.relatedTaskId && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => handleSelectExistingTask(item.relatedTaskId)}
                      >
                        Load in Studio
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

