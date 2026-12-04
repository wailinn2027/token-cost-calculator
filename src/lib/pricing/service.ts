import { ModelPricing, PricingCatalogue, ProviderSourceStatus } from "@/types/pricing";
import { OFFICIAL_MODELS_SNAPSHOT, OFFICIAL_PROVIDER_SOURCES } from "./officialSnapshot";
import { fetchOpenRouterModels } from "./openrouter";

// In-memory cache for server-side
interface CacheEntry {
  catalogue: PricingCatalogue;
  timestamp: number;
  ttlMs: number;
}

let serverCache: CacheEntry | null = null;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
// When the live feed fails, keep the fallback briefly so an upstream outage
// does not make every visitor wait for another timeout.
const FALLBACK_TTL_MS = 5 * 60 * 1000; // 5 minutes
let isRefreshing = false;

export function buildOfficialSourceStatuses(): ProviderSourceStatus[] {
  const statuses: ProviderSourceStatus[] = [];

  for (const [providerKey, source] of Object.entries(OFFICIAL_PROVIDER_SOURCES)) {
    if (providerKey === "OpenRouter") continue;
    const count = OFFICIAL_MODELS_SNAPSHOT.filter((m) => m.provider === providerKey).length;
    // Snapshot rates are verified by hand, so report the verification date,
    // not the time of this request.
    statuses.push({
      provider: source.name,
      sourceUrl: source.sourceUrl,
      sourceType: source.sourceType,
      lastChecked: source.verifiedAt,
      lastSuccessfulUpdate: source.verifiedAt,
      modelCount: count,
      status: "snapshot",
    });
  }

  return statuses;
}

export function deduplicateAndMergeModels(
  officialModels: ModelPricing[],
  openRouterModels: ModelPricing[]
): ModelPricing[] {
  const mergedMap = new Map<string, ModelPricing>();

  // Add official models first as highest priority
  for (const model of officialModels) {
    const key = `${model.provider.toLowerCase()}:${model.modelId.toLowerCase()}`;
    mergedMap.set(key, model);
  }

  // Add OpenRouter models that do not override official direct models
  for (const model of openRouterModels) {
    const key = `${model.provider.toLowerCase()}:${model.modelId.toLowerCase()}`;
    if (!mergedMap.has(key)) {
      mergedMap.set(key, model);
    }
  }

  return Array.from(mergedMap.values());
}

export async function getPricingCatalogue(forceRefresh = false): Promise<PricingCatalogue> {
  const now = Date.now();

  // Return cached result if valid and not forcing refresh
  if (
    !forceRefresh &&
    serverCache &&
    now - serverCache.timestamp < serverCache.ttlMs
  ) {
    return serverCache.catalogue;
  }

  // Prevent concurrent refresh storms
  if (isRefreshing && serverCache) {
    return serverCache.catalogue;
  }

  isRefreshing = true;

  try {
    const officialSources = buildOfficialSourceStatuses();
    const openRouterResult = await fetchOpenRouterModels(7000, forceRefresh);

    const sources: ProviderSourceStatus[] = [
      ...officialSources,
      openRouterResult.sourceStatus,
    ];

    const mergedModels = deduplicateAndMergeModels(
      OFFICIAL_MODELS_SNAPSHOT,
      openRouterResult.models
    );

    const isFallback = openRouterResult.sourceStatus.status === "error";

    // "A" = the live OpenRouter feed was fetched successfully; "P" = snapshot only.
    const sourceMode: "A" | "P" = isFallback ? "P" : "A";

    const catalogue: PricingCatalogue = {
      models: mergedModels,
      lastRefreshed: new Date().toISOString(),
      isFallback,
      sources,
      sourceMode,
    };

    serverCache = {
      catalogue,
      timestamp: now,
      ttlMs: isFallback ? FALLBACK_TTL_MS : CACHE_TTL_MS,
    };

    return catalogue;
  } catch {
    // If entire refresh fails, fall back gracefully to official snapshot
    const officialSources = buildOfficialSourceStatuses();
    const sourceMode = "P" as const;
    const fallbackCatalogue: PricingCatalogue = {
      models: OFFICIAL_MODELS_SNAPSHOT,
      lastRefreshed: serverCache?.catalogue.lastRefreshed || new Date().toISOString(),
      isFallback: true,
      sources: officialSources,
      sourceMode,
    };

    serverCache = {
      catalogue: fallbackCatalogue,
      timestamp: now,
      ttlMs: FALLBACK_TTL_MS,
    };

    return fallbackCatalogue;
  } finally {
    isRefreshing = false;
  }
}
