export type ModelPricing = {
  provider: string;
  modelId: string;
  modelName: string;

  inputPricePerMillion: number | null;
  cachedInputPricePerMillion: number | null;
  cacheWritePricePerMillion: number | null;
  outputPricePerMillion: number | null;

  currency: "USD";
  pricingType: "free" | "paid" | "unknown";

  contextLength?: number;
  supportsVision?: boolean;
  supportsTools?: boolean;

  sourceUrl: string;
  sourceType: "official" | "aggregator";
  fetchedAt: string;
  verifiedAt?: string;
  stale: boolean;

  // Optional provider-specific details & free tier nuances
  batchDiscountPercentage?: number; // e.g. 50 for 50% discount
  supportsBatch?: boolean;
  freeTierDetails?: {
    isFreeTokenRate: boolean;
    quotaNote?: string;
    rpm?: number;
    rpd?: number;
    tpm?: number;
  };
  notes?: string;

  /**
   * Higher rates for large prompts. When one request's prompt reaches
   * minPromptTokens, these rates apply to the whole request.
   */
  longContext?: LongContextPricing;
};

export type LongContextPricing = {
  minPromptTokens: number;
  inputPricePerMillion: number;
  cachedInputPricePerMillion: number | null;
  cacheWritePricePerMillion: number | null;
  outputPricePerMillion: number;
};

export type PricingCatalogue = {
  models: ModelPricing[];
  lastRefreshed: string;
  isFallback: boolean;
  sources: ProviderSourceStatus[];
  sourceMode?: "A" | "P";
};

export type ProviderSourceStatus = {
  provider: string;
  sourceUrl: string;
  sourceType: "official" | "aggregator";
  lastChecked: string;
  lastSuccessfulUpdate: string;
  modelCount: number;
  /** live = fetched just now; snapshot = hand-verified on lastSuccessfulUpdate; error = fetch failed. */
  status: "live" | "snapshot" | "fallback" | "error";
  errorDetails?: string;
};
