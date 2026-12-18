/**
 * Documented Mock AI Provider
 *
 * Used automatically when no external AI API key is configured (or as a
 * graceful fallback when an external provider fails or hits rate limits).
 * Generates deterministic, domain-aware task descriptions, actionable
 * breakdowns, and priority/deadline-ranked productivity suggestions.
 */

function detectDomain(title, category = '', description = '') {
  const text = `${title} ${category} ${description}`.toLowerCase();

  if (/(api|backend|server|database|schema|auth|deploy|bug|fix|code|react|frontend|test)/.test(text)) {
    return 'engineering';
  }
  if (/(design|ui|ux|wireframe|figma|mockup|layout|responsive|prototype)/.test(text)) {
    return 'design';
  }
  if (/(study|exam|learn|course|lecture|read|research|assignment|interview)/.test(text)) {
    return 'study';
  }
  if (/(report|presentation|meeting|proposal|email|client|review|slides|roadmap)/.test(text)) {
    return 'business';
  }
  if (/(workout|gym|run|health|doctor|meal|meditat|sleep|fitness)/.test(text)) {
    return 'health';
  }
  if (/(bill|tax|invoice|budget|finance|bank|payment|expense)/.test(text)) {
    return 'finance';
  }
  return 'general';
}

const DOMAIN_TEMPLATES = {
  engineering: {
    focus: 'Define technical requirements, implement modular changes, validate edge cases, and verify with automated checks.',
    criteria: [
      'Confirm inputs, edge cases, and error handling paths',
      'Implement clean, maintainable code following project conventions',
      'Verify functionality with tests and manual smoke checks',
    ],
    steps: (title) => [
      `Review existing code and requirements for "${title}"`,
      'Outline technical approach, data contracts, and edge cases',
      'Implement core logic in modular, testable units',
      'Add validation and error handling for invalid inputs',
      'Run tests and verify end-to-end behavior before marking complete',
    ],
  },
  design: {
    focus: 'Clarify user flow, establish visual hierarchy, design responsive breakpoints, and review accessibility contrast.',
    criteria: [
      'Layout adapts cleanly across desktop, tablet, and mobile viewports',
      'Interactive states (hover, focus, loading, empty) are clearly defined',
      'Typography, spacing, and color contrast meet readability standards',
    ],
    steps: (title) => [
      `Define user goals and layout hierarchy for "${title}"`,
      'Sketch low-fidelity wireframe for desktop and mobile views',
      'Refine component spacing, typography, and color tokens',
      'Review interactive states (loading, error, empty states)',
      'Share final design and verify responsiveness across breakpoints',
    ],
  },
  study: {
    focus: 'Break the topic into core concepts, practice active recall, and summarize key takeaways for quick revision.',
    criteria: [
      'Core concepts and definitions are documented in your own words',
      'At least one hands-on exercise or practice problem set is completed',
      'Weak areas are flagged for spaced repetition review',
    ],
    steps: (title) => [
      `Gather core syllabus or reference materials for "${title}"`,
      'Skim headings and list key concepts to master',
      'Study core concepts in focused 25-minute blocks with concise notes',
      'Complete practice questions or build a small example',
      'Summarize key takeaways and schedule a quick revision check',
    ],
  },
  business: {
    focus: 'Align on audience, structure key points with supporting data, and finalize clear next actions.',
    criteria: [
      'Key objectives, metrics, and takeaways are concise and verifiable',
      'Stakeholder questions or dependencies are identified upfront',
      'Action items include owners and target dates',
    ],
    steps: (title) => [
      `Clarify audience, goal, and key message for "${title}"`,
      'Collect supporting metrics, notes, or references',
      'Draft structured outline with executive summary first',
      'Review clarity, formatting, and open risks',
      'Send/present final deliverable and confirm next steps',
    ],
  },
  health: {
    focus: 'Set a realistic target, prepare necessary gear or schedule a dedicated slot, and log completion consistently.',
    criteria: [
      'Session fits comfortably into your daily schedule without burnout',
      'Warm-up, main activity, and recovery/hydration are included',
    ],
    steps: (title) => [
      `Block a dedicated time window for "${title}"`,
      'Prepare essentials (water, gear, or checklist) beforehand',
      'Start with a 5-minute warm-up or light transition',
      'Complete the main session at a sustainable pace',
      'Cool down and log progress to maintain consistency',
    ],
  },
  finance: {
    focus: 'Verify exact amounts, due dates, and account details to avoid late fees or reconciliation mismatches.',
    criteria: [
      'Amounts, statements, and due dates are double-checked',
      'Confirmation receipt or record is saved for future reference',
    ],
    steps: (title) => [
      `Gather statements, invoices, or account details for "${title}"`,
      'Verify exact amounts, due dates, and payment method',
      'Execute transaction or update budget tracker',
      'Save confirmation receipt and reconcile balance',
    ],
  },
  general: {
    focus: 'Clarify the desired outcome, gather needed resources, execute in focused steps, and verify completion.',
    criteria: [
      'Scope and definition of done are unambiguous',
      'Blockers or dependencies are resolved early',
    ],
    steps: (title) => [
      `Define what "done" looks like for "${title}"`,
      'Gather required files, links, or materials',
      'Complete the highest-impact portion first in a focused block',
      'Review output against your goal and tie up loose ends',
    ],
  },
};

const PRIORITY_WEIGHT = { High: 3, Medium: 2, Low: 1 };

function rankFocusTasks(tasks, now) {
  const openTasks = tasks.filter((t) => t.status !== 'Completed');

  return openTasks
    .map((task) => {
      const priorityScore = (PRIORITY_WEIGHT[task.priority] || 1) * 100;
      const deadlineTime = task.deadline ? new Date(task.deadline).getTime() : null;
      let deadlineScore = 0;
      let urgencyLabel = `${task.priority} priority`;

      if (deadlineTime !== null && !Number.isNaN(deadlineTime)) {
        const hoursLeft = (deadlineTime - now.getTime()) / (1000 * 60 * 60);
        if (hoursLeft < 0) {
          deadlineScore = 250;
          urgencyLabel = `Overdue • ${task.priority} priority`;
        } else if (hoursLeft <= 48) {
          deadlineScore = 150;
          urgencyLabel = `Due within 48h • ${task.priority} priority`;
        } else if (hoursLeft <= 168) {
          deadlineScore = 75;
          urgencyLabel = `Due this week • ${task.priority} priority`;
        } else {
          deadlineScore = 20;
        }
      }

      const statusScore = task.status === 'Pending' ? 15 : 5;
      return {
        task,
        score: priorityScore + deadlineScore + statusScore,
        deadlineTime: deadlineTime ?? Number.MAX_SAFE_INTEGER,
        urgencyLabel,
      };
    })
    .sort((a, b) => b.score - a.score || a.deadlineTime - b.deadlineTime)
    .slice(0, 3)
    .map(({ task, urgencyLabel }) => ({
      _id: task._id,
      title: task.title,
      priority: task.priority,
      status: task.status,
      deadline: task.deadline,
      reason: urgencyLabel,
    }));
}

function generateDescription({ title, category = 'General', priority = 'Medium', context = '' }) {
  const domain = detectDomain(title, category, context);
  const template = DOMAIN_TEMPLATES[domain];
  const urgencyNote =
    priority === 'High'
      ? 'High priority — schedule uninterrupted focus time and resolve blockers early.'
      : priority === 'Low'
        ? 'Low priority — batch with similar tasks or tackle after urgent items.'
        : 'Medium priority — plan steady progress ahead of your target deadline.';

  const parts = [
    `Objective: Complete "${title}" under the ${category} category.`,
    `Approach: ${template.focus}`,
    ...(context ? [`Context: ${context}`] : []),
    `Execution Notes: ${urgencyNote}`,
    `Checklist:\n${template.criteria.map((c) => `- ${c}`).join('\n')}`,
  ];

  return {
    description: parts.join('\n\n'),
    provider: 'mock',
    isMock: true,
    providerLabel: 'Mock AI (Deterministic Engine)',
  };
}

function breakdownTask({ title, description = '', category = 'General', priority = 'Medium' }) {
  const domain = detectDomain(title, category, description);
  const template = DOMAIN_TEMPLATES[domain];
  const rawSteps = [...template.steps(title)];

  if (priority === 'High' && rawSteps.length < 6) {
    rawSteps.unshift('Identify any immediate blockers or dependencies first');
  }

  return {
    steps: rawSteps.map((stepTitle) => ({
      title: stepTitle,
      completed: false,
      isAiGenerated: true,
    })),
    provider: 'mock',
    isMock: true,
    providerLabel: 'Mock AI (Deterministic Engine)',
  };
}

function generateSuggestions({ tasks = [], summary = {} }) {
  const now = new Date();
  const in48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const suggestions = [];

  const overdueTasks = tasks
    .filter((t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now)
    .sort((a, b) => (PRIORITY_WEIGHT[b.priority] || 1) - (PRIORITY_WEIGHT[a.priority] || 1));

  if (overdueTasks.length > 0) {
    const topOverdue = overdueTasks[0];
    suggestions.push({
      id: 'overdue-alert',
      type: 'warning',
      title: `Resolve ${overdueTasks.length} overdue task${overdueTasks.length > 1 ? 's' : ''}`,
      reason: `"${topOverdue.title}" (${topOverdue.priority} priority) is past its deadline. Complete it next or set a realistic target date.`,
      actionLabel: 'Review overdue tasks',
      filterPreset: { overdue: true },
      relatedTaskId: topOverdue._id,
    });
  }

  const dueSoonTasks = tasks
    .filter(
      (t) =>
        t.status !== 'Completed' &&
        t.deadline &&
        new Date(t.deadline) >= now &&
        new Date(t.deadline) <= in48Hours
    )
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  if (dueSoonTasks.length > 0) {
    const nextDue = dueSoonTasks[0];
    suggestions.push({
      id: 'due-soon-alert',
      type: 'priority',
      title: `Upcoming deadline: "${nextDue.title}"`,
      reason: `${dueSoonTasks.length} open task${dueSoonTasks.length > 1 ? 's are' : ' is'} due within 48 hours. Reserve focus time before the deadline hits.`,
      actionLabel: 'Sort by deadline',
      filterPreset: { sortBy: 'deadline', order: 'asc' },
      relatedTaskId: nextDue._id,
    });
  }

  const highPending = tasks
    .filter((t) => t.priority === 'High' && t.status === 'Pending')
    .sort((a, b) => {
      const aTime = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });

  if (highPending.length > 0) {
    suggestions.push({
      id: 'high-priority-focus',
      type: 'priority',
      title: `Start High-priority pending task: "${highPending[0].title}"`,
      reason: `You have ${highPending.length} pending high-priority task${highPending.length > 1 ? 's' : ''}. Tackling the earliest-deadline item first builds momentum.`,
      actionLabel: 'Filter High priority',
      filterPreset: { priority: 'High', status: 'Pending' },
      relatedTaskId: highPending[0]._id,
    });
  }

  const inProgressTasks = tasks.filter((t) => t.status === 'In Progress');
  if (inProgressTasks.length >= 3) {
    suggestions.push({
      id: 'wip-limit',
      type: 'focus',
      title: `Limit Work-in-Progress (${inProgressTasks.length} active)`,
      reason: 'Having too many tasks In Progress splits focus. Finish one active task before starting another.',
      actionLabel: 'View In Progress',
      filterPreset: { status: 'In Progress' },
    });
  }

  const missingDetails = tasks.filter(
    (t) => t.status !== 'Completed' && (!t.description || t.description.trim().length < 10)
  );
  if (missingDetails.length > 0 && suggestions.length < 4) {
    suggestions.push({
      id: 'enrich-descriptions',
      type: 'ai',
      title: `Add clarity to "${missingDetails[0].title}"`,
      reason: `${missingDetails.length} open task${missingDetails.length > 1 ? 's lack' : ' lacks'} detailed descriptions. Generate a clear description and checklist in AI Assistant.`,
      actionLabel: 'Open AI Assistant',
      relatedTaskId: missingDetails[0]._id,
    });
  }

  const noStepsHighOrMed = tasks.filter(
    (t) =>
      t.status !== 'Completed' &&
      t.priority !== 'Low' &&
      (!Array.isArray(t.subtasks) || t.subtasks.length === 0)
  );
  if (noStepsHighOrMed.length > 0 && suggestions.length < 4) {
    suggestions.push({
      id: 'break-large-task',
      type: 'breakdown',
      title: `Break down "${noStepsHighOrMed[0].title}" into steps`,
      reason: 'Smaller actionable steps reduce friction and improve on-time completion.',
      actionLabel: 'Break into steps',
      relatedTaskId: noStepsHighOrMed[0]._id,
    });
  }

  if (tasks.length === 0) {
    suggestions.push({
      id: 'welcome-start',
      type: 'onboarding',
      title: 'Create your first 3 tasks for today',
      reason: 'Start with 1 High-priority goal and 2 quick wins, then use the AI Description & Breakdown tools to plan execution.',
      actionLabel: 'Create first task',
    });
  } else if (suggestions.length === 0) {
    suggestions.push({
      id: 'all-on-track',
      type: 'success',
      title: 'Great momentum — your board is well organized!',
      reason: `You are at ${summary.completionRate ?? 0}% completion with no overdue blockers. Review upcoming deadlines or plan tomorrow's top priority.`,
      actionLabel: 'View all tasks',
    });
  }

  const recommendedTasks = rankFocusTasks(tasks, now);

  let focusTip = 'Batch similar tasks by category and protect a 45-minute deep-work block for your top priority.';
  if (overdueTasks.length > 0) {
    focusTip = 'Clear or reschedule overdue tasks first to restore trust in your daily plan.';
  } else if (recommendedTasks.length > 0) {
    focusTip = `Focus next on "${recommendedTasks[0].title}" (${recommendedTasks[0].reason}).`;
  } else if ((summary.completionRate ?? 0) >= 80 && tasks.length > 0) {
    focusTip = 'Strong completion rate! Keep upcoming deadlines realistic as you add new tasks.';
  }

  return {
    suggestions: suggestions.slice(0, 4),
    recommendedTasks,
    focusTip,
    provider: 'mock',
    isMock: true,
    providerLabel: 'Mock AI (Rule-based Engine)',
  };
}

module.exports = {
  generateDescription,
  breakdownTask,
  generateSuggestions,
};
