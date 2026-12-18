const { env } = require('../../config/env');

async function callExternalJsonPrompt(systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const endpoint = `${env.aiBaseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.aiApiKey}`,
      },
      body: JSON.stringify({
        model: env.aiModel,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new Error('External AI provider rate limit exceeded (429)');
    }

    if (!response.ok) {
      throw new Error(`External AI returned status ${response.status}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('External AI returned empty content');
    }

    return JSON.parse(content);
  } finally {
    clearTimeout(timeout);
  }
}

async function generateDescription({ title, category, priority, context }) {
  const parsed = await callExternalJsonPrompt(
    'You are a productivity assistant. Return JSON: {"description": "..."} with a concise objective, approach, and 2-3 bulleted acceptance criteria.',
    `Title: ${title}\nCategory: ${category}\nPriority: ${priority}\nAdditional context: ${context || 'None'}`
  );

  if (!parsed || typeof parsed.description !== 'string' || !parsed.description.trim()) {
    throw new Error('Invalid description payload from external AI');
  }

  return {
    description: parsed.description.trim(),
    provider: 'external',
    isMock: false,
    providerLabel: `External AI (${env.aiModel})`,
  };
}

async function breakdownTask({ title, description, category, priority }) {
  const parsed = await callExternalJsonPrompt(
    'You are a productivity assistant. Break the task into 4-6 concrete actionable steps. Return JSON: {"steps": ["step 1", "step 2", ...]}.',
    `Title: ${title}\nDescription: ${description || 'None'}\nCategory: ${category}\nPriority: ${priority}`
  );

  if (!parsed || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
    throw new Error('Invalid steps payload from external AI');
  }

  return {
    steps: parsed.steps
      .filter((s) => typeof s === 'string' && s.trim().length >= 2)
      .slice(0, 8)
      .map((stepTitle) => ({
        title: stepTitle.trim().slice(0, 200),
        completed: false,
        isAiGenerated: true,
      })),
    provider: 'external',
    isMock: false,
    providerLabel: `External AI (${env.aiModel})`,
  };
}

async function generateSuggestions({ tasks, summary }) {
  const compactTasks = tasks.slice(0, 15).map((t) => ({
    id: String(t._id),
    title: t.title,
    status: t.status,
    priority: t.priority,
    category: t.category,
    deadline: t.deadline,
    hasDescription: Boolean(t.description && t.description.trim().length > 10),
    subtasksCount: Array.isArray(t.subtasks) ? t.subtasks.length : 0,
  }));

  const parsed = await callExternalJsonPrompt(
    'You are a productivity coach. Return JSON: {"focusTip": "...", "suggestions": [{"id": "...", "type": "warning|priority|focus|ai|breakdown|success", "title": "...", "reason": "...", "actionLabel": "..."}], "recommendedTasks": [{"_id": "...", "title": "...", "priority": "High|Medium|Low", "status": "...", "reason": "..."}]} with at most 4 suggestions and 3 recommendedTasks.',
    `Summary: ${JSON.stringify(summary)}\nTasks: ${JSON.stringify(compactTasks)}`
  );

  if (!parsed || !Array.isArray(parsed.suggestions) || typeof parsed.focusTip !== 'string') {
    throw new Error('Invalid suggestions payload from external AI');
  }

  return {
    suggestions: parsed.suggestions.slice(0, 4),
    recommendedTasks: Array.isArray(parsed.recommendedTasks)
      ? parsed.recommendedTasks.slice(0, 3)
      : [],
    focusTip: parsed.focusTip,
    provider: 'external',
    isMock: false,
    providerLabel: `External AI (${env.aiModel})`,
  };
}

module.exports = {
  generateDescription,
  breakdownTask,
  generateSuggestions,
};
