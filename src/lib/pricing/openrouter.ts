import { z } from "zod";
import { ModelPricing, ProviderSourceStatus } from "@/types/pricing";

const OpenRouterModelSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  description: z.string().optional(),
  context_length: z.number().nullable().optional(),
  pricing: z
    .object({
      prompt: z.union([z.string(), z.number()]).nullable().optional(),
      completion: z.union([z.string(), z.number()]).nullable().optional(),
      input_cache_read: z.union([z.string(), z.number()]).nullable().optional(),
      input_cache_write: z.union([z.string(), z.number()]).nullable().optional(),
    })
    .nullable()
    .optional(),
  architecture: z
    .object({
      modality: z.string().optional(),
      input_modalities: z.array(z.string()).optional(),
      output_modalities: z.array(z.string()).optional(),
    })
    .nullable()
    .optional(),
  supported_parameters: z.array(z.string()).optional(),
});

const OpenRouterResponseSchema = z.object({
  data: z.array(OpenRouterModelSchema),
});

export type OpenRouterFetchResult = {
  models: ModelPricing[];
  sourceStatus: ProviderSourceStatus;
};

/**
 * Normalizes OpenRouter price per token to USD per 1M tokens.
 * Handles float strings, numbers, and null/unknown values safely.
 */
export function normalizePerMillion(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = typeof val === "string" ? parseFloat(val) : val;
  if (isNaN(num) || num < 0) return null; // -1 or negative means variable/router/unknown
  if (num === 0) return 0;
  return Math.round(num * 1_000_000 * 1_000_000) / 1_000_000;
}

/**
 * Parses raw OpenRouter data into normalized ModelPricing items.
 */
export function parseOpenRouterModels(
  rawList: unknown[],
  fetchedAt: string = new Date().toISOString()
): ModelPricing[] {
  const models: ModelPricing[] = [];

  for (const item of rawList) {
    const parseResult = OpenRouterModelSchema.safeParse(item);
    if (!parseResult.success) {
      continue;
    }
    const raw = parseResult.data;

    const inputPricePerM = normalizePerMillion(raw.pricing?.prompt);
    const outputPricePerM = normalizePerMillion(raw.pricing?.completion);
    const cachedInputPricePerM = normalizePerMillion(raw.pricing?.input_cache_read);
    const cacheWritePricePerM = normalizePerMillion(raw.pricing?.input_cache_write);

    // Determine pricing type
    // Genuinely free text token rate: both prompt and completion are strictly 0
    let pricingType: "free" | "paid" | "unknown" = "paid";
    if (inputPricePerM === 0 && outputPricePerM === 0) {
      pricingType = "free";
    } else if (inputPricePerM === null || outputPricePerM === null) {
      pricingType = "unknown";
    }

    // Provider inference from model id (e.g. "meta-llama/llama-3.3-70b-instruct" -> "Meta")
    let provider = "OpenRouter";
    if (raw.id.includes("/")) {
      const prefix = raw.id.split("/")[0];
      provider = prefix.charAt(0).toUpperCase() + prefix.slice(1);
    }

    const supportsVision =
      raw.architecture?.input_modalities?.includes("image") ||
      raw.architecture?.modality?.includes("image->text") ||
      false;

    const supportsTools =
      raw.supported_parameters?.includes("tools") ||
      raw.supported_parameters?.includes("tool_choice") ||
      false;

    models.push({
      provider,
      modelId: raw.id,
      modelName: raw.name || raw.id,
      inputPricePerMillion: inputPricePerM,
      cachedInputPricePerMillion: cachedInputPricePerM,
      cacheWritePricePerMillion: cacheWritePricePerM,
      outputPricePerMillion: outputPricePerM,
      currency: "USD",
      pricingType,
      contextLength: raw.context_length ?? undefined,
      supportsVision,
      supportsTools,
      sourceUrl: "https://openrouter.ai/api/v1/models",
      sourceType: "aggregator",
      fetchedAt,
      stale: false,
      notes: "Fetched via OpenRouter public API catalogue.",
    });
  }

  return models;
}

/**
 * Fetches live catalogue from OpenRouter with timeout and validation.
 */
export async function fetchOpenRouterModels(
  timeoutMs = 8000,
  forceRefresh = false
): Promise<OpenRouterFetchResult> {
  const url = "https://openrouter.ai/api/v1/models";
  const now = new Date().toISOString();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const headers: Record<string, string> = {
      "Accept": "application/json",
      "User-Agent": "TokenCostCalculator/1.0",
    };

    if (process.env.OPENROUTER_API_KEY) {
      headers["Authorization"] = `Bearer ${process.env.OPENROUTER_API_KEY}`;
    }

    const fetchOptions: RequestInit & { next?: { revalidate?: number | false } } = {
      signal: controller.signal,
      headers,
      ...(forceRefresh
        ? { cache: "no-store" }
        : { next: { revalidate: 21600 } }),
    };

    const response = await fetch(url, fetchOptions);
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`OpenRouter API responded with HTTP status ${response.status}`);
    }

    const json = await response.json();
    const validated = OpenRouterResponseSchema.parse(json);
    const models = parseOpenRouterModels(validated.data, now);

    return {
      models,
      sourceStatus: {
        provider: "OpenRouter",
        sourceUrl: url,
        sourceType: "aggregator",
        lastChecked: now,
        lastSuccessfulUpdate: now,
        modelCount: models.length,
        status: "live",
      },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown fetch failure";
    return {
      models: [],
      sourceStatus: {
        provider: "OpenRouter",
        sourceUrl: url,
        sourceType: "aggregator",
        lastChecked: now,
        lastSuccessfulUpdate: "never",
        modelCount: 0,
        status: "error",
        errorDetails: errorMsg,
      },
    };
  }
}
