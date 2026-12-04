import { ModelPricing } from "@/types/pricing";

export type UsageMode = "total" | "requests";

// Usage described the way people usually think about it: traffic per day.
export type RequestUsage = {
  requestsPerDay: number;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  days: number; // billing period, e.g. 30 for a month
};

export type CalculatorInputs = {
  totalTokens: number; // e.g. 933,900,000
  inputRatio: number; // 1 - 100 (%)
  cacheHitRate: number; // 0 - 100 (%)
  cacheWriteRate: number; // 0 - 100 (%)
  extraUsagePercent: number; // 0 - 10 (%)
  additionalCharges: number; // USD
  useBatchDiscount: boolean; // provider-specific batch discounts if supported
  usageMode: UsageMode; // "requests" derives totalTokens and inputRatio from requestUsage
  requestUsage: RequestUsage;
};

export type CostBreakdown = {
  // Tokens
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  adjustedInputTokens: number;
  adjustedOutputTokens: number;
  normalInputTokens: number;
  cachedInputTokens: number;
  cacheWriteTokens: number;

  // Normalization shares
  cachedShare: number;
  writeShare: number;
  normalInputShare: number;
  isNormalized: boolean;

  // Costs (in USD)
  normalInputCost: number | null;
  cachedInputCost: number | null;
  cacheWriteCost: number | null;
  outputCost: number | null;
  additionalCharges: number;
  batchDiscountApplied: number; // USD subtracted if batch enabled
  estimatedTotal: number | null;

  // Status flags
  longContextApplied: boolean; // the model's long-context rates were used
  hasUnknownPricing: boolean;
  missingPriceComponents: string[];
};

export const DEFAULT_CALCULATOR_INPUTS: CalculatorInputs = {
  totalTokens: 100_000_000,
  inputRatio: 90,
  cacheHitRate: 90,
  cacheWriteRate: 10,
  extraUsagePercent: 10,
  additionalCharges: 0,
  useBatchDiscount: false,
  usageMode: "total",
  requestUsage: {
    requestsPerDay: 1_000,
    inputTokensPerRequest: 2_000,
    outputTokensPerRequest: 500,
    days: 30,
  },
};

export const MAX_TOTAL_TOKENS = 1_000_000_000_000; // 1T

/**
 * Turns per-request usage into the total token count and input share the
 * calculator works with. The input ratio is kept exact so costs match the
 * per-request numbers; round it only for display.
 */
export function deriveTotalsFromRequests(
  usage: RequestUsage
): { totalTokens: number; inputRatio: number } | null {
  const perRequest = usage.inputTokensPerRequest + usage.outputTokensPerRequest;
  if (perRequest <= 0) return null;
  const totalTokens = Math.min(
    MAX_TOTAL_TOKENS,
    Math.round(usage.requestsPerDay * perRequest * usage.days)
  );
  const inputRatio = (usage.inputTokensPerRequest / perRequest) * 100;
  return { totalTokens, inputRatio };
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Builds safe calculator inputs from untrusted data (localStorage, URL).
 * Missing or invalid fields fall back to the defaults.
 */
export function sanitizeInputs(raw: unknown): CalculatorInputs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_CALCULATOR_INPUTS;
  const ru = (r.requestUsage && typeof r.requestUsage === "object"
    ? r.requestUsage
    : {}) as Record<string, unknown>;
  const inputs: CalculatorInputs = {
    totalTokens: Math.floor(clampNumber(r.totalTokens, d.totalTokens, 0, MAX_TOTAL_TOKENS)),
    inputRatio: clampNumber(r.inputRatio, d.inputRatio, 0, 100),
    cacheHitRate: clampNumber(r.cacheHitRate, d.cacheHitRate, 0, 100),
    cacheWriteRate: clampNumber(r.cacheWriteRate, d.cacheWriteRate, 0, 100),
    extraUsagePercent: clampNumber(r.extraUsagePercent, d.extraUsagePercent, 0, 10),
    additionalCharges: clampNumber(r.additionalCharges, d.additionalCharges, 0, 1_000_000_000),
    useBatchDiscount: r.useBatchDiscount === true,
    usageMode: r.usageMode === "requests" ? "requests" : "total",
    requestUsage: {
      requestsPerDay: Math.floor(clampNumber(ru.requestsPerDay, d.requestUsage.requestsPerDay, 0, 100_000_000)),
      inputTokensPerRequest: Math.floor(clampNumber(ru.inputTokensPerRequest, d.requestUsage.inputTokensPerRequest, 0, 10_000_000)),
      outputTokensPerRequest: Math.floor(clampNumber(ru.outputTokensPerRequest, d.requestUsage.outputTokensPerRequest, 0, 10_000_000)),
      days: Math.floor(clampNumber(ru.days, d.requestUsage.days, 1, 3_650)),
    },
  };
  // In requests mode the totals always follow the per-request numbers.
  if (inputs.usageMode === "requests") {
    const derived = deriveTotalsFromRequests(inputs.requestUsage);
    if (derived) Object.assign(inputs, derived);
  }
  return inputs;
}

/**
 * Prompt size of a single request, when known. Only per-request mode says
 * how large each prompt is; a lifetime total does not.
 */
export function promptTokensPerRequest(inputs: CalculatorInputs): number | null {
  return inputs.usageMode === "requests" ? inputs.requestUsage?.inputTokensPerRequest ?? null : null;
}

/** Returns the model with long-context rates swapped in when they apply. */
export function applyLongContext(
  inputs: CalculatorInputs,
  model: ModelPricing
): { model: ModelPricing; applied: boolean } {
  const prompt = promptTokensPerRequest(inputs);
  const tier = model.longContext;
  if (!tier || prompt === null || prompt < tier.minPromptTokens) {
    return { model, applied: false };
  }
  return {
    applied: true,
    model: {
      ...model,
      inputPricePerMillion: tier.inputPricePerMillion,
      cachedInputPricePerMillion: tier.cachedInputPricePerMillion,
      cacheWritePricePerMillion: tier.cacheWritePricePerMillion,
      outputPricePerMillion: tier.outputPricePerMillion,
    },
  };
}

export function calculateCost(
  inputs: CalculatorInputs,
  baseModel: ModelPricing
): CostBreakdown {
  const { model, applied: longContextApplied } = applyLongContext(inputs, baseModel);
  const {
    totalTokens,
    inputRatio,
    cacheHitRate,
    cacheWriteRate,
    extraUsagePercent,
    additionalCharges,
    useBatchDiscount,
  } = inputs;

  // 1. Token distribution
  const safeInputRatio = Math.min(100, Math.max(0, inputRatio));
  const inputTokens = (totalTokens * safeInputRatio) / 100;
  const outputTokens = totalTokens - inputTokens;

  // Extra token use: adjustedTokens = baseTokens * (1 + extraUsagePercent / 100)
  const safeExtraUsage = Math.max(0, extraUsagePercent);
  const adjustedInputTokens = inputTokens * (1 + safeExtraUsage / 100);
  const adjustedOutputTokens = outputTokens * (1 + safeExtraUsage / 100);

  // 2. Cache normalization
  // When cacheHitRate + cacheWriteRate > 100%, normalize
  const sum = cacheHitRate + cacheWriteRate;
  const isNormalized = sum > 100;

  const cachedShare = sum > 100 ? cacheHitRate / sum : cacheHitRate / 100;
  const writeShare = sum > 100 ? cacheWriteRate / sum : cacheWriteRate / 100;
  const normalInputShare = isNormalized ? 0 : Math.max(0, 1 - cachedShare - writeShare);

  const normalInputTokens = adjustedInputTokens * normalInputShare;
  const cachedInputTokens = adjustedInputTokens * cachedShare;
  const cacheWriteTokens = adjustedInputTokens * writeShare;

  // 3. Pricing resolution
  const missingPriceComponents: string[] = [];

  // Input price
  const inputPrice = model.inputPricePerMillion !== null && model.inputPricePerMillion !== undefined && model.inputPricePerMillion >= 0
    ? model.inputPricePerMillion
    : null;
  if (inputPrice === null && (normalInputTokens > 0 || model.inputPricePerMillion === null || (model.inputPricePerMillion !== undefined && model.inputPricePerMillion < 0))) {
    missingPriceComponents.push("input");
  }

  // Cached input price:
  // If model doesn't specify cachedInputPrice, or if cache hit tokens are 0:
  // Note: if cachedInputTokens > 0 and cachedInputPricePerMillion is null, check if provider doesn't support cache or bills at normal rate or is unknown
  const rawCached = model.cachedInputPricePerMillion !== null && model.cachedInputPricePerMillion !== undefined && model.cachedInputPricePerMillion >= 0
    ? model.cachedInputPricePerMillion
    : (model.cachedInputPricePerMillion === null ? inputPrice : null);
  const cachedPrice = rawCached;
  if (cachedPrice === null && cachedInputTokens > 0) {
    missingPriceComponents.push("cached_input");
  }

  // Cache write price:
  // When a provider does not separately bill cache writes (e.g., OpenAI, DeepSeek),
  // cache writes are billed at model.inputPricePerMillion (standard base input price) rather than $0.
  const rawCacheWrite =
    model.cacheWritePricePerMillion !== null && model.cacheWritePricePerMillion !== undefined && model.cacheWritePricePerMillion >= 0
      ? model.cacheWritePricePerMillion
      : (model.cacheWritePricePerMillion === null ? inputPrice : null);
  const cacheWritePrice = rawCacheWrite;
  if (cacheWritePrice === null && cacheWriteTokens > 0) {
    missingPriceComponents.push("cache_write");
  }

  // Output price
  const outputPrice = model.outputPricePerMillion !== null && model.outputPricePerMillion !== undefined && model.outputPricePerMillion >= 0
    ? model.outputPricePerMillion
    : null;
  if (outputPrice === null && adjustedOutputTokens > 0) {
    missingPriceComponents.push("output");
  }

  const hasUnknownPricing =
    model.pricingType === "unknown" ||
    (normalInputTokens > 0 && inputPrice === null) ||
    (cachedInputTokens > 0 && cachedPrice === null) ||
    (cacheWriteTokens > 0 && cacheWritePrice === null) ||
    (adjustedOutputTokens > 0 && outputPrice === null);

  // Component costs (normalized per 1M tokens)
  let normalInputCost: number | null = null;
  if (inputPrice !== null) {
    normalInputCost = (normalInputTokens / 1_000_000) * inputPrice;
  }

  let cachedInputCost: number | null = null;
  if (cachedPrice !== null) {
    cachedInputCost = (cachedInputTokens / 1_000_000) * cachedPrice;
  }

  let cacheWriteCost: number | null = null;
  if (cacheWritePrice !== null) {
    cacheWriteCost = (cacheWriteTokens / 1_000_000) * cacheWritePrice;
  }

  let outputCost: number | null = null;
  if (outputPrice !== null) {
    outputCost = (adjustedOutputTokens / 1_000_000) * outputPrice;
  }

  // Total estimation
  let estimatedTotal: number | null = null;
  let batchDiscountApplied = 0;

  if (
    normalInputCost !== null &&
    cachedInputCost !== null &&
    cacheWriteCost !== null &&
    outputCost !== null &&
    !hasUnknownPricing
  ) {
    let subtotal =
      normalInputCost +
      cachedInputCost +
      cacheWriteCost +
      outputCost;

    // Batch discount if enabled and supported with verified rates
    if (useBatchDiscount && model.supportsBatch && model.batchDiscountPercentage) {
      batchDiscountApplied = subtotal * (model.batchDiscountPercentage / 100);
      subtotal -= batchDiscountApplied;
    }

    estimatedTotal = subtotal + Math.max(0, additionalCharges || 0);
  }

  return {
    totalTokens,
    inputTokens,
    outputTokens,
    adjustedInputTokens,
    adjustedOutputTokens,
    normalInputTokens,
    cachedInputTokens,
    cacheWriteTokens,
    cachedShare,
    writeShare,
    normalInputShare,
    isNormalized,
    normalInputCost,
    cachedInputCost,
    cacheWriteCost,
    outputCost,
    additionalCharges: Math.max(0, additionalCharges || 0),
    batchDiscountApplied,
    estimatedTotal,
    longContextApplied,
    hasUnknownPricing,
    missingPriceComponents,
  };
}
