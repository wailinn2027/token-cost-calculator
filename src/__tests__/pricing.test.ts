import { describe, it, expect } from "vitest";
import { normalizePerMillion, parseOpenRouterModels } from "../lib/pricing/openrouter";
import { deduplicateAndMergeModels } from "../lib/pricing/service";
import { OFFICIAL_MODELS_SNAPSHOT } from "../lib/pricing/officialSnapshot";
import { ModelPricing } from "../types/pricing";

describe("Pricing Normalization and OpenRouter Adapter", () => {
  it("converts per-token prices to per-1M tokens accurately", () => {
    // 0.0000025 per token -> 2.50 per 1M tokens
    expect(normalizePerMillion("0.0000025")).toBe(2.5);
    expect(normalizePerMillion(0.0000025)).toBe(2.5);
    expect(normalizePerMillion("0.00001")).toBe(10);
    expect(normalizePerMillion("0")).toBe(0);
    expect(normalizePerMillion(0)).toBe(0);
  });

  it("handles null, undefined, empty, negative and invalid prices safely", () => {
    expect(normalizePerMillion(null)).toBeNull();
    expect(normalizePerMillion(undefined)).toBeNull();
    expect(normalizePerMillion("")).toBeNull();
    expect(normalizePerMillion("invalid")).toBeNull();
    expect(normalizePerMillion("-1")).toBeNull();
    expect(normalizePerMillion(-1)).toBeNull();
    expect(normalizePerMillion("-0.000001")).toBeNull();
  });

  it("parses raw OpenRouter model item correctly into ModelPricing", () => {
    const rawFixture = [
      {
        id: "meta-llama/llama-3.3-70b-instruct",
        name: "Meta: Llama 3.3 70B Instruct",
        context_length: 131072,
        pricing: {
          prompt: "0.00000012", // $0.12 / 1M
          completion: "0.00000030", // $0.30 / 1M
          input_cache_read: "0.00000006", // $0.06 / 1M
          input_cache_write: "0",
        },
        architecture: {
          input_modalities: ["text"],
          output_modalities: ["text"],
        },
        supported_parameters: ["tools", "tool_choice"],
      },
      {
        id: "google/gemini-2.0-flash-exp:free",
        name: "Google: Gemini 2.0 Flash Experimental (free)",
        context_length: 1048576,
        pricing: {
          prompt: "0",
          completion: "0",
        },
        architecture: {
          input_modalities: ["text", "image"],
          output_modalities: ["text"],
        },
        supported_parameters: ["tools"],
      },
      {
        id: "custom/unpriced-model",
        name: "Unpriced Model",
        pricing: null,
      },
    ];

    const models = parseOpenRouterModels(rawFixture, "2026-10-16T12:00:00Z");
    expect(models.length).toBe(3);

    // Paid model
    const llama = models[0];
    expect(llama.provider).toBe("Meta-llama");
    expect(llama.inputPricePerMillion).toBeCloseTo(0.12, 4);
    expect(llama.outputPricePerMillion).toBeCloseTo(0.3, 4);
    expect(llama.cachedInputPricePerMillion).toBeCloseTo(0.06, 4);
    expect(llama.pricingType).toBe("paid");
    expect(llama.supportsTools).toBe(true);
    expect(llama.supportsVision).toBe(false);

    // Free model
    const geminiFree = models[1];
    expect(geminiFree.pricingType).toBe("free");
    expect(geminiFree.inputPricePerMillion).toBe(0);
    expect(geminiFree.outputPricePerMillion).toBe(0);
    expect(geminiFree.supportsVision).toBe(true);

    // Unknown model
    const unpriced = models[2];
    expect(unpriced.pricingType).toBe("unknown");
    expect(unpriced.inputPricePerMillion).toBeNull();
    expect(unpriced.outputPricePerMillion).toBeNull();
  });

  it("marks negative pricing (e.g. -1 for router models) as unknown and avoids negative cost calculation", () => {
    const rawFixture = [
      {
        id: "openrouter/auto",
        name: "Auto Router",
        pricing: {
          prompt: "-1",
          completion: "-1",
        },
      },
    ];

    const models = parseOpenRouterModels(rawFixture, "2026-10-16T12:00:00Z");
    expect(models.length).toBe(1);
    expect(models[0].pricingType).toBe("unknown");
    expect(models[0].inputPricePerMillion).toBeNull();
    expect(models[0].outputPricePerMillion).toBeNull();
  });

  it("deduplicates models and preserves official provider prices over aggregator prices", () => {
    const openRouterGpt4o: ModelPricing = {
      provider: "OpenAI",
      modelId: "gpt-6.2-sol",
      modelName: "OpenAI: GPT-6.2 Sol (Aggregator)",
      inputPricePerMillion: 3.0, // aggregator markup
      cachedInputPricePerMillion: 1.5,
      cacheWritePricePerMillion: 0,
      outputPricePerMillion: 12.0,
      currency: "USD",
      pricingType: "paid",
      sourceUrl: "https://openrouter.ai/api/v1/models",
      sourceType: "aggregator",
      fetchedAt: "2026-10-16T12:00:00Z",
      stale: false,
    };

    const merged = deduplicateAndMergeModels(OFFICIAL_MODELS_SNAPSHOT, [openRouterGpt4o]);
    const foundGpt4o = merged.find(
      (m) => m.provider.toLowerCase() === "openai" && m.modelId.toLowerCase() === "gpt-6.2-sol"
    );

    expect(foundGpt4o).toBeDefined();
    // Official price must be preserved ($2.00, not $3.00)
    expect(foundGpt4o?.sourceType).toBe("official");
    expect(foundGpt4o?.inputPricePerMillion).toBe(2.0);
  });
});
