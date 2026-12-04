import { LongContextPricing, ModelPricing } from "@/types/pricing";

type ProviderSource = {
  name: string;
  sourceUrl: string;
  sourceType: "official" | "aggregator";
  verifiedAt: string;
};

export const OFFICIAL_PROVIDER_SOURCES: Record<string, ProviderSource> = {
  OpenAI: {
    name: "OpenAI",
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    sourceType: "official",
    verifiedAt: "2026-12-04T00:00:00Z",
  },
  Anthropic: {
    name: "Anthropic",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    sourceType: "official",
    verifiedAt: "2026-11-03T00:00:00Z",
  },
  Google: {
    name: "Google Gemini",
    sourceUrl: "https://aistudio.google.com/docs/pricing",
    sourceType: "official",
    verifiedAt: "2026-12-04T00:00:00Z",
  },
  DeepSeek: {
    name: "DeepSeek",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    sourceType: "official",
    verifiedAt: "2026-12-04T00:00:00Z",
  },
  xAI: {
    name: "xAI",
    sourceUrl: "https://docs.grok.com/docs/models",
    sourceType: "official",
    verifiedAt: "2026-12-04T00:00:00Z",
  },
  OpenRouter: {
    name: "OpenRouter",
    sourceUrl: "https://openrouter.ai/api/v1/models",
    sourceType: "aggregator",
    verifiedAt: "2026-12-04T00:00:00Z",
  },
};

type SnapshotEntry = {
  provider: keyof typeof OFFICIAL_PROVIDER_SOURCES;
  modelId: string;
  modelName: string;
  input: number;
  cachedInput: number | null;
  /** null = provider does not bill cache writes separately (billed at the input rate). */
  cacheWrite: number | null;
  output: number;
  contextLength?: number;
  batchDiscount?: number;
  vision?: boolean;
  notes: string;
  longContext?: LongContextPricing;
};

// Long-context tiers, as listed on each provider's pricing page.
const openAiLong = (input: number, cached: number, output: number): LongContextPricing => ({
  // OpenAI: short context is <= 272K input tokens.
  minPromptTokens: 272_001,
  inputPricePerMillion: input,
  cachedInputPricePerMillion: cached,
  cacheWritePricePerMillion: null,
  outputPricePerMillion: output,
});
const grokLong = (input: number, cached: number, output: number): LongContextPricing => ({
  // xAI: the higher rate applies at or above 200K prompt tokens.
  minPromptTokens: 200_000,
  inputPricePerMillion: input,
  cachedInputPricePerMillion: cached,
  cacheWritePricePerMillion: null,
  outputPricePerMillion: output,
});

function toModel(e: SnapshotEntry): ModelPricing {
  const source = OFFICIAL_PROVIDER_SOURCES[e.provider];
  return {
    provider: e.provider,
    modelId: e.modelId,
    modelName: e.modelName,
    inputPricePerMillion: e.input,
    cachedInputPricePerMillion: e.cachedInput,
    cacheWritePricePerMillion: e.cacheWrite,
    outputPricePerMillion: e.output,
    currency: "USD",
    pricingType: "paid",
    contextLength: e.contextLength,
    supportsVision: e.vision ?? true,
    supportsTools: true,
    supportsBatch: e.batchDiscount !== undefined,
    batchDiscountPercentage: e.batchDiscount,
    sourceUrl: source.sourceUrl,
    sourceType: "official",
    fetchedAt: source.verifiedAt,
    verifiedAt: source.verifiedAt,
    stale: false,
    notes: e.notes,
    longContext: e.longContext,
  };
}

/**
 * Snapshot of official provider list prices (USD per 1M tokens), copied by hand
 * from each provider's pricing page on the verifiedAt date of its source above.
 * Update this file whenever a provider changes prices or retires a model.
 * The first entry is the calculator's default model.
 */
export const OFFICIAL_MODELS_SNAPSHOT: ModelPricing[] = (
  [
    // --- OpenAI (standard tier, short context <= 272K input tokens) ---
    { provider: "OpenAI", modelId: "gpt-6.2-sol", modelName: "GPT-6.2 Sol", input: 2.0, cachedInput: 0.1, cacheWrite: null, output: 10.0, batchDiscount: 50, notes: "Standard tier, short context (<= 272K input). Long-context requests are billed higher. 50% off via Batch API.", longContext: openAiLong(4.0, 0.2, 15.0) },
    { provider: "OpenAI", modelId: "gpt-6.2-astra", modelName: "GPT-6.2 Astra", input: 8.0, cachedInput: 0.4, cacheWrite: null, output: 40.0, batchDiscount: 50, notes: "Standard tier, short context (<= 272K input). Long-context requests are billed higher. 50% off via Batch API.", longContext: openAiLong(16.0, 0.8, 60.0) },
    { provider: "OpenAI", modelId: "gpt-6.1-terra", modelName: "GPT-6.1 Terra", input: 1.0, cachedInput: 0.05, cacheWrite: null, output: 5.0, batchDiscount: 50, notes: "Standard tier, short context (<= 272K input). Long-context requests are billed higher. 50% off via Batch API.", longContext: openAiLong(2.0, 0.1, 7.5) },
    { provider: "OpenAI", modelId: "gpt-6-luna", modelName: "GPT-6 Luna", input: 0.1, cachedInput: 0.01, cacheWrite: null, output: 0.5, batchDiscount: 50, notes: "Standard tier, short context (<= 272K input). Long-context requests are billed higher. 50% off via Batch API.", longContext: openAiLong(0.2, 0.02, 0.75) },

    // --- Anthropic (cache write = 5-minute TTL rate, 1.25x input) ---
    { provider: "Anthropic", modelId: "claude-opus-5-5", modelName: "Claude Opus 5.5", input: 4.0, cachedInput: 0.2, cacheWrite: 5.0, output: 20.0, contextLength: 1_000_000, batchDiscount: 50, notes: "Cache write shown at the 5-minute TTL rate. 50% off via Message Batches API." },
    { provider: "Anthropic", modelId: "claude-sonnet-5-5", modelName: "Claude Sonnet 5.5", input: 2.0, cachedInput: 0.1, cacheWrite: 2.5, output: 10.0, contextLength: 1_000_000, batchDiscount: 50, notes: "Cache write shown at the 5-minute TTL rate. 50% off via Message Batches API." },
    { provider: "Anthropic", modelId: "claude-haiku-5-5", modelName: "Claude Haiku 5.5", input: 0.1, cachedInput: 0.01, cacheWrite: 0.125, output: 0.5, contextLength: 1_000_000, batchDiscount: 50, notes: "Rate for prompts up to 100K tokens ($0.50 / $2.50 beyond). 50% off via Message Batches API.", longContext: { minPromptTokens: 100_001, inputPricePerMillion: 0.5, cachedInputPricePerMillion: 0.05, cacheWritePricePerMillion: 0.625, outputPricePerMillion: 2.5 } },
    { provider: "Anthropic", modelId: "claude-fable-5-2", modelName: "Claude Fable 5.2", input: 8.0, cachedInput: 0.2, cacheWrite: 10.0, output: 40.0, contextLength: 1_000_000, batchDiscount: 50, notes: "Anthropic's most capable widely released model. 50% off via Message Batches API." },

    // --- Google Gemini (paid tier, implicit caching only) ---
    { provider: "Google", modelId: "gemini-4-neon", modelName: "Gemini 4 Neon", input: 3.0, cachedInput: 0.15, cacheWrite: null, output: 15.0, batchDiscount: 50, notes: "Paid tier. Implicit context caching. 50% off via Batch API." },
    { provider: "Google", modelId: "gemini-4-carbon", modelName: "Gemini 4 Carbon", input: 4.0, cachedInput: 0.2, cacheWrite: null, output: 20.0, batchDiscount: 50, notes: "Paid tier. Implicit context caching. 50% off via Batch API." },
    { provider: "Google", modelId: "gemini-4-hydrogen", modelName: "Gemini 4 Hydrogen", input: 1.5, cachedInput: 0.075, cacheWrite: null, output: 7.5, batchDiscount: 50, notes: "Paid tier. Implicit context caching. 50% off via Batch API." },
    { provider: "Google", modelId: "gemini-3.8-flash", modelName: "Gemini 3.8 Flash", input: 0.75, cachedInput: 0.075, cacheWrite: null, output: 3.75, batchDiscount: 50, notes: "Promotional rate through Dec 31, 2026. From Jan 1, 2027: $1.50 input / $0.15 cached / $7.50 output." },

    // --- DeepSeek (peak-hour rates; off-peak is 50% cheaper) ---
    { provider: "DeepSeek", modelId: "deepseek-v4-pro", modelName: "DeepSeek V4 Pro", input: 1.32, cachedInput: 0.044, cacheWrite: null, output: 3.96, contextLength: 1_000_000, vision: false, notes: "Peak-hour rate. Off-peak: $0.66 input / $0.022 cache hit / $1.98 output." },
    { provider: "DeepSeek", modelId: "deepseek-flash", modelName: "DeepSeek V4.1 Flash", input: 0.3, cachedInput: 0.006, cacheWrite: null, output: 1.2, contextLength: 1_000_000, vision: false, notes: "Peak-hour rate. Off-peak: $0.15 input / $0.003 cache hit / $0.60 output." },

    // --- xAI (prompts under 200K tokens) ---
    { provider: "xAI", modelId: "grok-4.7", modelName: "Grok 4.7", input: 2.0, cachedInput: 0.5, cacheWrite: null, output: 6.0, contextLength: 500_000, notes: "Rate for prompts under 200K tokens; larger prompts are billed higher.", longContext: grokLong(4.0, 1.0, 12.0) },
    { provider: "xAI", modelId: "grok-4.3", modelName: "Grok 4.3", input: 1.25, cachedInput: 0.2, cacheWrite: null, output: 2.5, contextLength: 1_000_000, notes: "Rate for prompts under 200K tokens; larger prompts are billed higher.", longContext: grokLong(2.5, 0.4, 5.0) },
  ] satisfies SnapshotEntry[]
).map(toModel);
