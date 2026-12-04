import { describe, it, expect } from "vitest";
import { encodeShareState, decodeShareState } from "../lib/shareState";
import {
  DEFAULT_CALCULATOR_INPUTS,
  deriveTotalsFromRequests,
  sanitizeInputs,
  MAX_TOTAL_TOKENS,
} from "../lib/calculator";

const selected = { provider: "Anthropic", modelId: "claude-sonnet-5-5" };
const compared = [
  { provider: "OpenAI", modelId: "gpt-6.2-sol" },
  { provider: "Anthropic", modelId: "claude-sonnet-5-5" },
  { provider: "Google", modelId: "gemini-4-hydrogen" },
  { provider: "OpenRouter", modelId: "meta-llama/llama-5:free" },
];

describe("deriveTotalsFromRequests", () => {
  it("turns per-request traffic into totals", () => {
    expect(
      deriveTotalsFromRequests({
        requestsPerDay: 1_000,
        inputTokensPerRequest: 2_000,
        outputTokensPerRequest: 500,
        days: 30,
      })
    ).toEqual({ totalTokens: 75_000_000, inputRatio: 80 });
  });

  it("returns null when a request has no tokens", () => {
    expect(
      deriveTotalsFromRequests({ requestsPerDay: 10, inputTokensPerRequest: 0, outputTokensPerRequest: 0, days: 30 })
    ).toBeNull();
  });
});

describe("share links", () => {
  it("round-trips total-mode inputs and model choices", () => {
    const inputs = { ...DEFAULT_CALCULATOR_INPUTS, totalTokens: 420_000_000, inputRatio: 70, useBatchDiscount: true };
    const decoded = decodeShareState("?" + encodeShareState({ inputs, selected, compared }));
    expect(decoded?.inputs).toEqual(inputs);
    expect(decoded?.selected).toEqual(selected);
    expect(decoded?.compared).toEqual(compared);
  });

  it("round-trips per-request inputs", () => {
    const requestUsage = { requestsPerDay: 5_000, inputTokensPerRequest: 6_000, outputTokensPerRequest: 400, days: 30 };
    const inputs = sanitizeInputs({ ...DEFAULT_CALCULATOR_INPUTS, usageMode: "requests", requestUsage });
    const decoded = decodeShareState("?" + encodeShareState({ inputs, selected, compared }));
    expect(decoded?.inputs.usageMode).toBe("requests");
    expect(decoded?.inputs.requestUsage).toEqual(requestUsage);
    expect(decoded?.inputs.totalTokens).toBe(960_000_000);
  });

  it("clamps tampered values and ignores malformed models", () => {
    const decoded = decodeShareState("?t=1e99&ir=-5&ch=95&cw=40&ex=abc&m=nocolon&cmp=a:b");
    expect(decoded?.inputs.totalTokens).toBe(MAX_TOTAL_TOKENS);
    expect(decoded?.inputs.inputRatio).toBe(0);
    expect(decoded!.inputs.cacheHitRate + decoded!.inputs.cacheWriteRate).toBeLessThanOrEqual(100);
    expect(decoded?.inputs.extraUsagePercent).toBe(DEFAULT_CALCULATOR_INPUTS.extraUsagePercent);
    expect(decoded?.selected).toBeNull();
    expect(decoded?.compared).toBeNull();
  });

  it("returns null for URLs without an estimate", () => {
    expect(decodeShareState("")).toBeNull();
    expect(decodeShareState("?utm_source=x")).toBeNull();
  });
});
