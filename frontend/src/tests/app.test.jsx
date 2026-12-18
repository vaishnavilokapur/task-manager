import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { TOKEN_STORAGE_KEY } from '../services/axiosClient';
import { authApi } from '../services/auth.api';
import { tasksApi } from '../services/tasks.api';
import { dashboardApi } from '../services/dashboard.api';
import { aiApi } from '../services/ai.api';
import { ProtectedRoute, PublicOnlyRoute } from '../layouts/ProtectedRoute';
import { AppLayout } from '../layouts/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { TasksPage } from '../pages/TasksPage';
import { AiAssistantPage } from '../pages/AiAssistantPage';

vi.mock('../services/auth.api', () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    getCurrentUser: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock('../services/tasks.api', () => ({
  tasksApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

vi.mock('../services/dashboard.api', () => ({
  dashboardApi: {
    getStats: vi.fn(),
  },
}));

vi.mock('../services/ai.api', () => ({
  aiApi: {
    generateDescription: vi.fn(),
    breakdownTask: vi.fn(),
    getSuggestions: vi.fn(),
  },
}));

function renderAppAt(initialEntries = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<PublicOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/ai-assistant" element={<AiAssistantPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('TaskFlow AI Frontend Integration & UI Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderAppAt(['/dashboard']);
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('validates login form, shows server error on failure, and logs in successfully', async () => {
    const user = userEvent.setup();
    authApi.login.mockRejectedValueOnce({
      response: { data: { error: { message: 'Invalid email or password' } } },
    });

    renderAppAt(['/login']);

    // Empty submit triggers client validation
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    // Wrong credentials show server error alert
    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);

    // Valid login navigates to dashboard
    authApi.login.mockResolvedValueOnce({
      user: { _id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
      token: 'jwt-token-123',
    });
    dashboardApi.getStats.mockResolvedValueOnce({
      summary: {
        totalTasks: 0,
        completedTasks: 0,
        inProgressTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
        dueSoonTasks: 0,
        completionRate: 0,
      },
      byPriority: { High: 0, Medium: 0, Low: 0 },
      recentTasks: [],
    });
    aiApi.getSuggestions.mockResolvedValueOnce({
      suggestions: [],
      recommendedTasks: [],
      focusTip: 'Create your first task.',
      providerLabel: 'Mock AI (Rule-based Engine)',
    });

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('heading', { name: /welcome back, alice/i })).toBeInTheDocument();
  });

  it('validates registration form (password length & confirmation mismatch) and registers user', async () => {
    const user = userEvent.setup();
    renderAppAt(['/register']);

    await user.type(screen.getByLabelText(/full name/i), 'Bob');
    await user.type(screen.getByLabelText(/email address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'different');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();

    authApi.register.mockResolvedValueOnce({
      user: { _id: 'u2', name: 'Bob Tester', email: 'bob@example.com' },
      token: 'jwt-bob',
    });
    dashboardApi.getStats.mockResolvedValueOnce({
      summary: {
        totalTasks: 0,
        completedTasks: 0,
        inProgressTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
        dueSoonTasks: 0,
        completionRate: 0,
      },
      byPriority: { High: 0, Medium: 0, Low: 0 },
      recentTasks: [],
    });
    aiApi.getSuggestions.mockResolvedValueOnce({
      suggestions: [],
      recommendedTasks: [],
      focusTip: 'Welcome!',
      providerLabel: 'Mock AI (Rule-based Engine)',
    });

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.type(screen.getByLabelText(/^password$/i), 'Password123!');
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/confirm password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /welcome back, bob/i })).toBeInTheDocument();
  });

  it('renders Dashboard statistics, recent tasks, AI suggestions, and error states', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    authApi.getCurrentUser.mockResolvedValueOnce({
      user: { _id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
    });
    dashboardApi.getStats.mockResolvedValueOnce({
      summary: {
        totalTasks: 4,
        completedTasks: 2,
        inProgressTasks: 1,
        pendingTasks: 1,
        overdueTasks: 1,
        dueSoonTasks: 1,
        completionRate: 50,
      },
      byPriority: { High: 2, Medium: 1, Low: 1 },
      recentTasks: [
        {
          _id: 't1',
          title: 'Finish Security Audit',
          category: 'Work',
          priority: 'High',
          status: 'In Progress',
          deadline: null,
        },
      ],
    });
    aiApi.getSuggestions.mockResolvedValueOnce({
      providerLabel: 'Mock AI (Rule-based Engine)',
      focusTip: 'Focus next on "Finish Security Audit".',
      recommendedTasks: [
        {
          _id: 't1',
          title: 'Finish Security Audit',
          priority: 'High',
          reason: 'Overdue • High priority',
        },
      ],
      suggestions: [
        {
          id: 'overdue-alert',
          type: 'warning',
          title: 'Resolve 1 overdue task',
          reason: 'Finish Security Audit is past deadline.',
          actionLabel: 'Review overdue tasks',
        },
      ],
    });

    renderAppAt(['/dashboard']);

    expect(await screen.findByText(/welcome back, alice/i)).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Mock AI (Rule-based Engine)')).toBeInTheDocument();
    expect(screen.getByText(/resolve 1 overdue task/i)).toBeInTheDocument();
    expect(screen.getAllByText('Finish Security Audit').length).toBeGreaterThanOrEqual(1);
  });

  it('supports task creation with AI tools, search/filtering, editing, deletion, and mobile drawer toggle', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    authApi.getCurrentUser.mockResolvedValueOnce({
      user: { _id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
    });

    const initialTasks = [
      {
        _id: 't1',
        title: 'Write API Docs',
        description: 'Document endpoints',
        category: 'Work',
        priority: 'High',
        status: 'Pending',
        deadline: null,
        subtasks: [],
      },
    ];

    tasksApi.list.mockResolvedValue({
      tasks: initialTasks,
      pagination: { total: 1, page: 1, limit: 12, totalPages: 1 },
    });

    renderAppAt(['/tasks']);

    expect(await screen.findByText('Write API Docs')).toBeInTheDocument();

    // Responsive sidebar drawer toggle
    const openMenuBtn = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(openMenuBtn);
    expect(document.querySelector('.sidebar')).toHaveClass('sidebar-open');
    await user.click(screen.getByRole('button', { name: /close navigation menu/i }));
    expect(document.querySelector('.sidebar')).not.toHaveClass('sidebar-open');

    // Open Add Task modal & invoke AI Generate Description + AI Break Into Steps
    await user.click(screen.getByRole('button', { name: /add task/i }));
    await user.type(screen.getByLabelText(/task title/i), 'Deploy Production API');

    aiApi.generateDescription.mockResolvedValueOnce({
      description: 'Objective: Deploy Production API safely.',
      isMock: true,
    });
    await user.click(screen.getByRole('button', { name: /ai generate description/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/description/i)).toHaveValue(
        'Objective: Deploy Production API safely.'
      );
    });

    aiApi.breakdownTask.mockResolvedValueOnce({
      steps: [
        { title: 'Verify env variables', completed: false, isAiGenerated: true },
        { title: 'Run smoke tests', completed: false, isAiGenerated: true },
      ],
      isMock: true,
    });
    await user.click(screen.getByRole('button', { name: /ai break into steps/i }));
    expect(await screen.findByText('Verify env variables')).toBeInTheDocument();

    tasksApi.create.mockResolvedValueOnce({ _id: 't2', title: 'Deploy Production API' });
    await user.click(screen.getByRole('button', { name: /create task/i }));
    expect(tasksApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Deploy Production API',
        description: 'Objective: Deploy Production API safely.',
        subtasks: expect.arrayContaining([
          expect.objectContaining({ title: 'Verify env variables' }),
        ]),
      })
    );

    // Edit task
    tasksApi.update.mockResolvedValueOnce({
      _id: 't1',
      title: 'Write Complete API Docs',
      category: 'Work',
      priority: 'High',
      status: 'Pending',
      subtasks: [],
    });
    await user.click(screen.getByRole('button', { name: /edit write api docs/i }));
    const titleInput = screen.getByLabelText(/task title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Write Complete API Docs');
    await user.click(screen.getByRole('button', { name: /save changes/i }));
    expect(tasksApi.update).toHaveBeenCalledWith(
      't1',
      expect.objectContaining({ title: 'Write Complete API Docs' })
    );

    // Search and filter
    await user.type(screen.getByPlaceholderText(/search tasks by title/i), 'Docs');
    await user.selectOptions(screen.getByLabelText(/filter by priority/i), 'High');
    await waitFor(() => {
      expect(tasksApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ search: 'Docs', priority: 'High' })
      );
    });

    // Delete task (2-step confirmation)
    tasksApi.remove.mockResolvedValueOnce({ deletedTaskId: 't1' });
    await user.click(screen.getByRole('button', { name: /delete write api docs/i }));
    await user.click(screen.getByRole('button', { name: /^confirm$/i }));
    expect(tasksApi.remove).toHaveBeenCalledWith('t1');
  });

  it('handles AI Assistant generation, error state, and saving to tasks', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    authApi.getCurrentUser.mockResolvedValueOnce({
      user: { _id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
    });
    tasksApi.list.mockResolvedValue({ tasks: [] });
    aiApi.getSuggestions.mockResolvedValue({
      suggestions: [],
      focusTip: 'Start by planning a task.',
      providerLabel: 'Mock AI (Rule-based Engine)',
    });

    renderAppAt(['/ai-assistant']);

    expect(await screen.findByRole('heading', { name: /ai productivity assistant/i })).toBeInTheDocument();

    // Error state when AI endpoint rejects
    aiApi.generateDescription.mockRejectedValueOnce({
      response: { data: { error: { message: 'Too many AI requests' } } },
    });
    await user.type(screen.getByLabelText(/task title/i), 'Refactor Auth Module');
    await user.click(screen.getByRole('button', { name: /description only/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many ai requests/i);

    // Success path
    aiApi.generateDescription.mockResolvedValueOnce({
      description: 'Structured refactor plan.',
      provider: 'mock',
      providerLabel: 'Mock AI (Deterministic Engine)',
    });
    aiApi.breakdownTask.mockResolvedValueOnce({
      steps: [{ title: 'Extract middleware', completed: false, isAiGenerated: true }],
      provider: 'mock',
      providerLabel: 'Mock AI (Deterministic Engine)',
    });

    await user.click(screen.getByRole('button', { name: /generate full plan/i }));
    expect(await screen.findByText('Extract middleware')).toBeInTheDocument();
    expect(screen.getByLabelText(/generated description/i)).toHaveValue('Structured refactor plan.');

    tasksApi.create.mockResolvedValueOnce({ _id: 't9', title: 'Refactor Auth Module' });
    await user.click(screen.getByRole('button', { name: /save as new task/i }));
    expect(tasksApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Refactor Auth Module',
        description: 'Structured refactor plan.',
      })
    );
  });

  it('displays loading indicator while dashboard fetches and renders error alert on failure', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'valid-token');
    authApi.getCurrentUser.mockResolvedValueOnce({
      user: { _id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
    });

    let rejectDashboard;
    dashboardApi.getStats.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectDashboard = reject;
        })
    );
    aiApi.getSuggestions.mockResolvedValueOnce({ suggestions: [] });

    renderAppAt(['/dashboard']);
    expect(await screen.findByText(/loading your dashboard/i)).toBeInTheDocument();

    rejectDashboard({
      response: { data: { error: { message: 'Database unavailable' } } },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/database unavailable/i);
  });
});
