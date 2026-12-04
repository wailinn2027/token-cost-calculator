import { describe, it, expect } from "vitest";
import { calculateCost, DEFAULT_CALCULATOR_INPUTS } from "../lib/calculator";
import { ModelPricing } from "../types/pricing";

const samplePaidModel: ModelPricing = {
  provider: "OpenAI",
  modelId: "gpt-4o",
  modelName: "GPT-4o",
  inputPricePerMillion: 2.5,
  cachedInputPricePerMillion: 1.25,
  cacheWritePricePerMillion: null,
  outputPricePerMillion: 10.0,
  currency: "USD",
  pricingType: "paid",
  sourceUrl: "https://developers.openai.com/api/docs/pricing",
  sourceType: "official",
  fetchedAt: "2026-10-16T12:00:00Z",
  stale: false,
  supportsBatch: true,
  batchDiscountPercentage: 50,
};

const sampleFreeModel: ModelPricing = {
  provider: "Google",
  modelId: "gemini-2.0-flash-exp:free",
  modelName: "Gemini 2.0 Flash Experimental (Free)",
  inputPricePerMillion: 0,
  cachedInputPricePerMillion: 0,
  cacheWritePricePerMillion: 0,
  outputPricePerMillion: 0,
  currency: "USD",
  pricingType: "free",
  sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  sourceType: "official",
  fetchedAt: "2026-10-16T12:00:00Z",
  stale: false,
};

const sampleUnknownModel: ModelPricing = {
  provider: "Unknown",
  modelId: "custom-model",
  modelName: "Custom Model",
  inputPricePerMillion: null,
  cachedInputPricePerMillion: null,
  cacheWritePricePerMillion: null,
  outputPricePerMillion: null,
  currency: "USD",
  pricingType: "unknown",
  sourceUrl: "https://example.com",
  sourceType: "aggregator",
  fetchedAt: "2026-10-16T12:00:00Z",
  stale: false,
};

describe("Calculator Engine", () => {
  it("calculates default configuration with 100M tokens accurately", () => {
    const result = calculateCost(DEFAULT_CALCULATOR_INPUTS, samplePaidModel);

    // Default inputs:
    // totalTokens = 100M
    // inputRatio = 90% -> base input = 90M, base output = 10M
    // extraUsage = 10% -> adjusted input = 99M, adjusted output = 11M
    // cacheHitRate = 90%, cacheWriteRate = 10% -> sum = 100% -> no normalization
    // normalInputShare = 0, cachedShare = 0.9, writeShare = 0.1
    // normalInputTokens = 0
    // cachedInputTokens = 99M * 0.9 = 89.1M
    // cacheWriteTokens = 99M * 0.1 = 9.9M

    expect(result.totalTokens).toBe(100_000_000);
    expect(result.inputTokens).toBe(90_000_000);
    expect(result.outputTokens).toBe(10_000_000);
    expect(result.adjustedInputTokens).toBeCloseTo(99_000_000, 0);
    expect(result.adjustedOutputTokens).toBeCloseTo(11_000_000, 0);
    expect(result.isNormalized).toBe(false);

    // Costs:
    // cachedInputCost = 89.1 * 1.25 = 111.375
    // cacheWriteCost = 9.9 * 2.5 (fallback to inputPricePerMillion) = 24.75
    // outputCost = 11 * 10 = 110.0
    // estimatedTotal = 111.375 + 24.75 + 110.0 = 246.125
    expect(result.cachedInputCost).toBeCloseTo(111.375, 2);
    expect(result.cacheWriteCost).toBeCloseTo(24.75, 2);
    expect(result.outputCost).toBeCloseTo(110.0, 2);
    expect(result.estimatedTotal).toBeCloseTo(246.125, 2);
    expect(result.hasUnknownPricing).toBe(false);
  });

  it("calculates explicit 933.9M tokens accurately", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      totalTokens: 933_900_000,
    };
    const result = calculateCost(inputs, samplePaidModel);

    expect(result.totalTokens).toBe(933_900_000);
    expect(result.inputTokens).toBe(840_510_000);
    expect(result.outputTokens).toBe(93_390_000);
    expect(result.adjustedInputTokens).toBeCloseTo(924_561_000, 0);
    expect(result.adjustedOutputTokens).toBeCloseTo(102_729_000, 0);
    expect(result.cachedInputCost).toBeCloseTo(1040.131125, 2);
    expect(result.cacheWriteCost).toBeCloseTo(231.14025, 2);
    expect(result.outputCost).toBeCloseTo(1027.29, 2);
    expect(result.estimatedTotal).toBeCloseTo(2298.561375, 2);
  });

  it("normalizes cache shares when cacheHitRate + cacheWriteRate > 100%", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      cacheHitRate: 80,
      cacheWriteRate: 40, // sum = 120 > 100
    };

    const result = calculateCost(inputs, samplePaidModel);

    expect(result.isNormalized).toBe(true);
    expect(result.cachedShare).toBeCloseTo(80 / 120, 4);
    expect(result.writeShare).toBeCloseTo(40 / 120, 4);
    expect(result.normalInputShare).toBe(0);
  });

  it("calculates normal input share correctly when sum < 100%", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      cacheHitRate: 40,
      cacheWriteRate: 10, // sum = 50%
    };

    const result = calculateCost(inputs, samplePaidModel);

    expect(result.isNormalized).toBe(false);
    expect(result.cachedShare).toBe(0.4);
    expect(result.writeShare).toBe(0.1);
    expect(result.normalInputShare).toBeCloseTo(0.5, 4);
    expect(result.normalInputCost).toBeGreaterThan(0);
  });

  it("applies extra usage percentage correctly from 0% to 10%", () => {
    const zeroExtra = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, extraUsagePercent: 0 },
      samplePaidModel
    );
    expect(zeroExtra.adjustedInputTokens).toBe(zeroExtra.inputTokens);
    expect(zeroExtra.adjustedOutputTokens).toBe(zeroExtra.outputTokens);

    const fiveExtra = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, extraUsagePercent: 5 },
      samplePaidModel
    );
    expect(fiveExtra.adjustedInputTokens).toBeCloseTo(zeroExtra.inputTokens * 1.05, 0);
  });

  it("handles genuinely free models with $0 cost", () => {
    const result = calculateCost(DEFAULT_CALCULATOR_INPUTS, sampleFreeModel);
    expect(result.normalInputCost).toBe(0);
    expect(result.cachedInputCost).toBe(0);
    expect(result.outputCost).toBe(0);
    expect(result.estimatedTotal).toBe(0);
    expect(result.hasUnknownPricing).toBe(false);
  });

  it("handles unknown pricing safely without assuming $0", () => {
    const result = calculateCost(DEFAULT_CALCULATOR_INPUTS, sampleUnknownModel);
    expect(result.hasUnknownPricing).toBe(true);
    expect(result.estimatedTotal).toBeNull();
    expect(result.missingPriceComponents.length).toBeGreaterThan(0);
  });

  it("handles batch discounts when enabled and supported", () => {
    const withoutBatch = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, useBatchDiscount: false },
      samplePaidModel
    );
    const withBatch = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, useBatchDiscount: true },
      samplePaidModel
    );

    expect(withoutBatch.estimatedTotal).not.toBeNull();
    expect(withBatch.estimatedTotal).not.toBeNull();
    expect(withBatch.estimatedTotal!).toBeCloseTo(withoutBatch.estimatedTotal! * 0.5, 2);
    expect(withBatch.batchDiscountApplied).toBeGreaterThan(0);
  });

  it("includes additional charges directly in total", () => {
    const result = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, additionalCharges: 50 },
      samplePaidModel
    );
    const baseline = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, additionalCharges: 0 },
      samplePaidModel
    );

    expect(result.estimatedTotal!).toBeCloseTo(baseline.estimatedTotal! + 50, 2);
  });

  it("handles extremely large token counts without overflow", () => {
    const result = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, totalTokens: 100_000_000_000 }, // 100 Billion
      samplePaidModel
    );
    expect(result.estimatedTotal).toBeGreaterThan(100_000);
    expect(Number.isFinite(result.estimatedTotal)).toBe(true);
  });

  it("ensures increasing cache write rate never decreases total cost for unbilled write providers", () => {
    const costZeroWrite = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, cacheHitRate: 50, cacheWriteRate: 0 },
      samplePaidModel
    );
    const costTwentyWrite = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, cacheHitRate: 50, cacheWriteRate: 20 },
      samplePaidModel
    );

    // Normal input rate is $2.50, cache write falls back to base input rate $2.50
    // Shifting from normal input to cache write keeps cost identical, never reducing it
    expect(costTwentyWrite.estimatedTotal!).toBeGreaterThanOrEqual(costZeroWrite.estimatedTotal!);
  });

  it("bills cache write at explicit rate when provider defines cacheWritePricePerMillion", () => {
    const anthropicModel: ModelPricing = {
      ...samplePaidModel,
      provider: "Anthropic",
      inputPricePerMillion: 3.0,
      cachedInputPricePerMillion: 0.3,
      cacheWritePricePerMillion: 3.75,
    };
    const result = calculateCost(
      { ...DEFAULT_CALCULATOR_INPUTS, cacheHitRate: 50, cacheWriteRate: 20 },
      anthropicModel
    );
    // adjusted input tokens: 99M, writeShare: 0.2 -> write tokens: 19.8M -> cost: 19.8 * 3.75 = 74.25
    expect(result.cacheWriteCost).toBeCloseTo(74.25, 2);
  });

  it("rejects negative pricing components and marks cost as unknown", () => {
    const negativePriceModel: ModelPricing = {
      ...samplePaidModel,
      inputPricePerMillion: -1,
    };
    const result = calculateCost(DEFAULT_CALCULATOR_INPUTS, negativePriceModel);
    expect(result.hasUnknownPricing).toBe(true);
    expect(result.estimatedTotal).toBeNull();
    expect(result.missingPriceComponents).toContain("input");
  });
});
