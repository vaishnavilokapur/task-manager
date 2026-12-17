const { env } = require('../../config/env');
const externalAi = require('./externalAi.provider');
const mockAi = require('./mockAi.provider');

/**
 * AI Service Orchestrator
 *
 * Routes AI requests to the external LLM provider only when an API key is
 * present in backend environment variables (and AI_PROVIDER !== 'mock').
 * Automatically falls back to the documented Mock AI service on external
 * errors/timeouts/rate-limits, explicitly labeling the active provider.
 */
function shouldUseExternal() {
  if (env.aiProvider === 'mock') return false;
  return Boolean(env.aiApiKey && env.aiApiKey.trim().length > 0);
}

async function runWithFallback(methodName, payload) {
  if (shouldUseExternal()) {
    try {
      const result = await externalAi[methodName](payload);
      return { ...result, fallbackUsed: false };
    } catch (error) {
      if (!env.isTest) {
        console.warn(`External AI fallback to mock (${methodName}):`, error.message);
      }
      const fallbackResult = mockAi[methodName](payload);
      return {
        ...fallbackResult,
        fallbackUsed: true,
        fallbackReason: error.message,
      };
    }
  }

  const mockResult = mockAi[methodName](payload);
  return {
    ...mockResult,
    fallbackUsed: false,
  };
}

module.exports = {
  generateDescription: (payload) => runWithFallback('generateDescription', payload),
  breakdownTask: (payload) => runWithFallback('breakdownTask', payload),
  generateSuggestions: (payload) => runWithFallback('generateSuggestions', payload),
};
