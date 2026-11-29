/** Model pricing helpers for Settings modal (BYOK cost estimates). */

export const MODEL_COSTS = {
  'deepseek-chat': { input: 0.14, output: 0.28 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
  deepseek: { input: 0.14, output: 0.28 },
  'gemini-2.5-flash': { input: 0.075, output: 0.30 },
  'gemini-2.0-flash': { input: 0.075, output: 0.30 },
  'gemini-1.5-flash': { input: 0.075, output: 0.30 },
  'gemini-2.0-pro': { input: 1.25, output: 5.00 },
  'gemini-1.5-pro': { input: 1.25, output: 5.00 },
  'gpt-4o-mini': { input: 0.15, output: 0.60 },
  'gpt-4o': { input: 2.50, output: 10.00 },
  'o1-mini': { input: 3.00, output: 12.00 },
  'o1-preview': { input: 15.00, output: 60.00 },
  o1: { input: 15.00, output: 60.00 },
  'o3-mini': { input: 1.10, output: 4.40 },
  'claude-3-5-haiku': { input: 0.80, output: 4.00 },
  'claude-3-haiku': { input: 0.25, output: 1.25 },
  'claude-3-5-sonnet': { input: 3.00, output: 15.00 },
  'claude-sonnet-4': { input: 3.00, output: 15.00 },
  'claude-opus': { input: 15.00, output: 75.00 },
};

export function getModelPricing(modelId) {
  const id = modelId.toLowerCase();
  for (const [key, val] of Object.entries(MODEL_COSTS)) {
    if (id.includes(key)) return val;
  }
  return { input: 1.0, output: 3.0 };
}

export function getModelCostScore(modelId) {
  const pricing = getModelPricing(modelId);
  return pricing.input + pricing.output * 3;
}
