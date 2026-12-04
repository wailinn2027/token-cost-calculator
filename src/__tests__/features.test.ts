import { describe, it, expect } from "vitest";
import { calculateCost, sanitizeInputs, DEFAULT_CALCULATOR_INPUTS, CalculatorInputs } from "../lib/calculator";
import { OFFICIAL_MODELS_SNAPSHOT } from "../lib/pricing/officialSnapshot";
import { computeBudgetRow } from "../components/BudgetPlanner";
import { csvCell, buildModelCostCsv } from "../lib/csv";

const model = (id: string) => OFFICIAL_MODELS_SNAPSHOT.find((m) => m.modelId === id)!;

// Plain inputs: no cache, no overhead, so costs are easy to check by hand.
const requests = (inputTokensPerRequest: number): CalculatorInputs =>
  sanitizeInputs({
    ...DEFAULT_CALCULATOR_INPUTS,
    cacheHitRate: 0,
    cacheWriteRate: 0,
    extraUsagePercent: 0,
    usageMode: "requests",
    requestUsage: { requestsPerDay: 100, inputTokensPerRequest, outputTokensPerRequest: 1_000, days: 10 },
  });

describe("long-context pricing", () => {
  it("uses short-context rates below the threshold", () => {
    const r = calculateCost(requests(200_000), model("gpt-6.2-sol"));
    expect(r.longContextApplied).toBe(false);
    // 200M input x $2 + 1M output x $10
    expect(r.estimatedTotal).toBeCloseTo(410, 6);
  });

  it("switches the whole request to long-context rates above the threshold", () => {
    const r = calculateCost(requests(300_000), model("gpt-6.2-sol"));
    expect(r.longContextApplied).toBe(true);
    // 300M input x $4 + 1M output x $15
    expect(r.estimatedTotal).toBeCloseTo(1_215, 6);
  });

  it("applies Grok's tier at exactly 200K and Haiku's above 100K", () => {
    expect(calculateCost(requests(200_000), model("grok-4.7")).longContextApplied).toBe(true);
    expect(calculateCost(requests(100_000), model("claude-haiku-5-5")).longContextApplied).toBe(false);
    expect(calculateCost(requests(100_001), model("claude-haiku-5-5")).longContextApplied).toBe(true);
  });

  it("never applies in total-tokens mode or to models without a tier", () => {
    const total = { ...requests(500_000), usageMode: "total" as const };
    expect(calculateCost(total, model("gpt-6.2-sol")).longContextApplied).toBe(false);
    expect(calculateCost(requests(500_000), model("gemini-4-neon")).longContextApplied).toBe(false);
  });
});

describe("budget planner", () => {
  it("scales tokens and requests per day to the budget", () => {
    const inputs = requests(2_000); // 3M tokens over 10 days
    const row = computeBudgetRow(inputs, model("gpt-6.2-sol"), 100)!;
    // planned: 2M x $2 + 1M x $10 = $14
    expect(row.estimatedTotal).toBeCloseTo(14, 6);
    expect(row.fits).toBe(true);
    expect(row.affordableTokens).toBeCloseTo(3_000_000 * (100 / 14), 0);
    expect(row.affordableRequestsPerDay).toBeCloseTo(100 * (100 / 14), 6);
  });

  it("reserves additional charges before buying tokens", () => {
    const inputs = { ...requests(2_000), additionalCharges: 50 };
    const row = computeBudgetRow(inputs, model("gpt-6.2-sol"), 100)!;
    expect(row.affordableTokens).toBeCloseTo(3_000_000 * (50 / 14), 0);
  });
});

describe("CSV export", () => {
  it("escapes quotes, commas and spreadsheet formulas", () => {
    expect(csvCell('Model "X", v2')).toBe('"Model ""X"", v2"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(-1)).toBe("-1");
    expect(csvCell(null)).toBe("");
  });

  it("writes a header and one row per model", () => {
    const rows = OFFICIAL_MODELS_SNAPSHOT.slice(0, 3).map((m) => ({
      model: m,
      costResult: calculateCost(DEFAULT_CALCULATOR_INPUTS, m),
    }));
    const lines = buildModelCostCsv(rows).split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("Estimated total (USD)");
    expect(lines[1]).toContain("gpt-6.2-sol");
  });
});
