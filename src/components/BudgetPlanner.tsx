"use client";

import React, { useMemo, useState } from "react";
import { Wallet, CheckCircle2, XCircle } from "lucide-react";
import { CalculatorInputs, calculateCost } from "@/lib/calculator";
import { ModelPricing } from "@/types/pricing";
import { formatCurrency, formatTokenCount } from "@/lib/utils";
import { NumberInput } from "./NumberInput";

interface BudgetPlannerProps {
  inputs: CalculatorInputs;
  comparedModels: ModelPricing[];
  allModels: ModelPricing[];
  onSelectModel: (model: ModelPricing) => void;
}

type BudgetRow = {
  model: ModelPricing;
  estimatedTotal: number;
  affordableTokens: number;
  affordableRequestsPerDay: number | null;
  fits: boolean;
  isCompared: boolean;
};

const BUDGET_PRESETS = [10, 50, 100, 500, 1000];
const CHEAPEST_TO_SHOW = 4;

/**
 * Works backwards from a budget: with the current usage shape (input ratio,
 * cache rates, overhead, batch), how many tokens does each model allow?
 * Cost is linear in tokens, so the per-token rate scales directly.
 */
export function computeBudgetRow(
  inputs: CalculatorInputs,
  model: ModelPricing,
  budget: number
): Omit<BudgetRow, "isCompared"> | null {
  const result = calculateCost(inputs, model);
  if (result.estimatedTotal === null || inputs.totalTokens <= 0) return null;

  const usageCost = result.estimatedTotal - result.additionalCharges;
  const spendable = Math.max(0, budget - result.additionalCharges);
  const costPerToken = usageCost / inputs.totalTokens;
  const affordableTokens = costPerToken > 0 ? spendable / costPerToken : Infinity;

  let affordableRequestsPerDay: number | null = null;
  if (inputs.usageMode === "requests") {
    const u = inputs.requestUsage;
    const tokensPerRequestPeriod = (u.inputTokensPerRequest + u.outputTokensPerRequest) * u.days;
    if (tokensPerRequestPeriod > 0) {
      affordableRequestsPerDay = affordableTokens / tokensPerRequestPeriod;
    }
  }

  return {
    model,
    estimatedTotal: result.estimatedTotal,
    affordableTokens,
    affordableRequestsPerDay,
    fits: result.estimatedTotal <= budget,
  };
}

const sameModel = (a: ModelPricing, b: ModelPricing) =>
  a.provider === b.provider && a.modelId === b.modelId;

export const BudgetPlanner: React.FC<BudgetPlannerProps> = ({
  inputs,
  comparedModels,
  allModels,
  onSelectModel,
}) => {
  const [budget, setBudget] = useState<number>(100);

  const rows = useMemo<BudgetRow[]>(() => {
    const compared = comparedModels
      .map((m) => computeBudgetRow(inputs, m, budget))
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .map((r) => ({ ...r, isCompared: true }));

    // Cheapest verified paid models that are not already compared
    const cheapest = allModels
      .filter(
        (m) =>
          m.pricingType === "paid" &&
          m.sourceType === "official" &&
          !comparedModels.some((c) => sameModel(c, m))
      )
      .map((m) => computeBudgetRow(inputs, m, budget))
      .filter((r): r is NonNullable<typeof r> => r !== null && r.estimatedTotal > 0)
      .sort((a, b) => a.estimatedTotal - b.estimatedTotal)
      .slice(0, CHEAPEST_TO_SHOW)
      .map((r) => ({ ...r, isCompared: false }));

    return [...compared, ...cheapest];
  }, [inputs, comparedModels, allModels, budget]);

  const period =
    inputs.usageMode === "requests" ? `${inputs.requestUsage.days} days` : "your lifetime usage";

  return (
    <section
      aria-labelledby="budget-planner-title"
      className="glass-panel p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 mb-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200/50 dark:border-slate-800/50">
        <div>
          <h2 id="budget-planner-title" className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-4 h-4 text-indigo-500" />
            Budget Planner
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            How much usage your budget buys for {period}, with your current input ratio, cache and batch settings.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
          <span>Budget</span>
          <span className="relative w-32">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 z-10">$</span>
            <NumberInput
              inputMode="decimal"
              min={0}
              step={10}
              value={budget}
              aria-label="Budget in US dollars"
              onValueChange={setBudget}
              className="glass-input w-full pl-6 py-2 text-xs rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[38px]"
            />
          </span>
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-3">
        {BUDGET_PRESETS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={budget === value}
            onClick={() => setBudget(value)}
            className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold transition ${
              budget === value
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            ${value.toLocaleString()}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto mt-3">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="text-slate-500 dark:text-slate-400 border-b border-slate-200/50 dark:border-slate-800/50">
            <tr>
              <th className="py-2 pr-3 font-medium">Model</th>
              <th className="py-2 px-3 font-medium text-right">Planned usage costs</th>
              <th className="py-2 px-3 font-medium text-right">Budget buys</th>
              {inputs.usageMode === "requests" && (
                <th className="py-2 px-3 font-medium text-right">Requests / day</th>
              )}
              <th className="py-2 pl-3 font-medium text-right">Fits?</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/40 dark:divide-slate-800/40">
            {rows.map((row, i) => (
              <React.Fragment key={`${row.model.provider}:${row.model.modelId}`}>
                {i > 0 && !row.isCompared && rows[i - 1].isCompared && (
                  <tr>
                    <td colSpan={5} className="pt-3 pb-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                      Cheapest other verified models
                    </td>
                  </tr>
                )}
                <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-2 pr-3">
                    <button
                      type="button"
                      onClick={() => onSelectModel(row.model)}
                      className="text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                      title="Show this model in the cost breakdown"
                    >
                      <span className="font-semibold text-slate-900 dark:text-white">{row.model.modelName}</span>
                      <span className="text-slate-400"> · {row.model.provider}</span>
                    </button>
                  </td>
                  <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                    {formatCurrency(row.estimatedTotal)}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-white">
                    {Number.isFinite(row.affordableTokens) ? `${formatTokenCount(row.affordableTokens)} tokens` : "Unlimited"}
                  </td>
                  {inputs.usageMode === "requests" && (
                    <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                      {row.affordableRequestsPerDay === null || !Number.isFinite(row.affordableRequestsPerDay)
                        ? "—"
                        : Math.floor(row.affordableRequestsPerDay).toLocaleString()}
                    </td>
                  )}
                  <td className="py-2 pl-3 text-right">
                    {row.fits ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Yes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                        <XCircle className="w-3.5 h-3.5" /> {Math.round((budget / row.estimatedTotal) * 100)}%
                      </span>
                    )}
                  </td>
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-400 mt-2">
        &ldquo;Fits?&rdquo; shows the share of your planned usage the budget covers when it falls short.
      </p>
    </section>
  );
};
