import { CalculatorInputs, DEFAULT_CALCULATOR_INPUTS, sanitizeInputs } from "./calculator";

export type ModelKey = { provider: string; modelId: string };

export type ShareState = {
  inputs: CalculatorInputs;
  selected: ModelKey | null;
  compared: ModelKey[] | null;
};

const COMPARE_SLOTS = 4;
// Provider names and model IDs are short; cap length so a crafted URL stays cheap.
const MAX_KEY_LENGTH = 200;

function encodeKey(key: ModelKey): string {
  return `${key.provider}:${key.modelId}`;
}

function decodeKey(value: string | null): ModelKey | null {
  if (!value || value.length > MAX_KEY_LENGTH) return null;
  const sep = value.indexOf(":");
  if (sep <= 0 || sep === value.length - 1) return null;
  return { provider: value.slice(0, sep), modelId: value.slice(sep + 1) };
}

/**
 * Serializes an estimate into URL query parameters. Only values that differ
 * from the defaults are written, so links stay short.
 */
export function encodeShareState(state: {
  inputs: CalculatorInputs;
  selected: ModelKey;
  compared: ModelKey[];
}): string {
  const { inputs, selected, compared } = state;
  const d = DEFAULT_CALCULATOR_INPUTS;
  const p = new URLSearchParams();

  if (inputs.usageMode === "requests") {
    const u = inputs.requestUsage;
    p.set("mode", "r");
    p.set("rpd", String(u.requestsPerDay));
    p.set("in", String(u.inputTokensPerRequest));
    p.set("out", String(u.outputTokensPerRequest));
    p.set("days", String(u.days));
  } else {
    p.set("t", String(inputs.totalTokens));
    p.set("ir", String(inputs.inputRatio));
  }
  if (inputs.cacheHitRate !== d.cacheHitRate) p.set("ch", String(inputs.cacheHitRate));
  if (inputs.cacheWriteRate !== d.cacheWriteRate) p.set("cw", String(inputs.cacheWriteRate));
  if (inputs.extraUsagePercent !== d.extraUsagePercent) p.set("ex", String(inputs.extraUsagePercent));
  if (inputs.additionalCharges !== d.additionalCharges) p.set("ac", String(inputs.additionalCharges));
  if (inputs.useBatchDiscount) p.set("batch", "1");

  p.set("m", encodeKey(selected));
  p.set("cmp", compared.map(encodeKey).join(","));
  return p.toString();
}

/** True when the query string carries a shared estimate. */
export function hasShareState(search: string): boolean {
  const p = new URLSearchParams(search);
  return p.has("t") || p.has("mode") || p.has("m");
}

/**
 * Reads a shared estimate from a query string. Every value is validated and
 * clamped; anything missing or malformed falls back to the defaults.
 */
export function decodeShareState(search: string): ShareState | null {
  if (!hasShareState(search)) return null;
  const p = new URLSearchParams(search);
  const d = DEFAULT_CALCULATOR_INPUTS;
  const num = (key: string, fallback: number) => (p.has(key) ? Number(p.get(key)) : fallback);

  const inputs = sanitizeInputs({
    totalTokens: num("t", d.totalTokens),
    inputRatio: num("ir", d.inputRatio),
    cacheHitRate: num("ch", d.cacheHitRate),
    cacheWriteRate: num("cw", d.cacheWriteRate),
    extraUsagePercent: num("ex", d.extraUsagePercent),
    additionalCharges: num("ac", d.additionalCharges),
    useBatchDiscount: p.get("batch") === "1",
    usageMode: p.get("mode") === "r" ? "requests" : "total",
    requestUsage: {
      requestsPerDay: num("rpd", d.requestUsage.requestsPerDay),
      inputTokensPerRequest: num("in", d.requestUsage.inputTokensPerRequest),
      outputTokensPerRequest: num("out", d.requestUsage.outputTokensPerRequest),
      days: num("days", d.requestUsage.days),
    },
  });

  // Cache shares may not exceed 100% together; keep the hit rate, trim writes.
  if (inputs.cacheHitRate + inputs.cacheWriteRate > 100) {
    inputs.cacheWriteRate = 100 - inputs.cacheHitRate;
  }

  const compared = (p.get("cmp") ?? "")
    .split(",")
    .map(decodeKey)
    .filter((k): k is ModelKey => k !== null)
    .slice(0, COMPARE_SLOTS);

  return {
    inputs,
    selected: decodeKey(p.get("m")),
    compared: compared.length === COMPARE_SLOTS ? compared : null,
  };
}
