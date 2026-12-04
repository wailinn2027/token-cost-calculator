"use client";

import React from "react";
import { CostBreakdown } from "@/lib/calculator";
import { ModelPricing } from "@/types/pricing";
import { formatNumber, formatCurrency, formatTokenCount } from "@/lib/utils";
import { Coins, Zap, Layers, Award } from "lucide-react";

interface SummaryCardsProps {
  breakdown: CostBreakdown | null;
  selectedModel: ModelPricing | null;
  cheapestModel: { model: ModelPricing; cost: number } | null;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({
  breakdown,
  selectedModel,
  cheapestModel,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {/* Total Tokens Card */}
      <div className="glass-panel p-4 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
          <span className="text-xs font-medium">Total Lifetime Tokens</span>
          <Coins className="w-4 h-4 text-indigo-500" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {breakdown ? formatTokenCount(breakdown.totalTokens) : "—"}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          {breakdown ? formatTokenCount(breakdown.totalTokens) : "0M"} tokens base
        </p>
      </div>

      {/* Input / Output Adjusted Split */}
      <div className="glass-panel p-4 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
          <span className="text-xs font-medium">Effective Input / Output</span>
          <Layers className="w-4 h-4 text-indigo-500" />
        </div>
        <div className="text-lg font-semibold text-slate-900 dark:text-white">
          {breakdown
            ? `${formatNumber(breakdown.adjustedInputTokens)} in / ${formatNumber(
                breakdown.adjustedOutputTokens
              )} out`
            : "—"}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
          Includes extra usage & cache shares
        </p>
      </div>

      {/* Selected Model Estimated Cost - HERO CARD */}
      <div className="glass-panel p-5 rounded-xl border-2 border-indigo-500/80 dark:border-indigo-500/80 bg-gradient-to-br from-indigo-500/10 via-indigo-500/5 to-transparent dark:from-indigo-950/40 dark:via-indigo-900/20 dark:to-transparent shadow-lg shadow-indigo-500/10 dark:shadow-indigo-950/30 relative overflow-hidden sm:col-span-2 lg:col-span-1">
        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-300 mb-1">
          <span className="text-xs font-bold tracking-wide uppercase">
            {selectedModel ? selectedModel.modelName : "Selected Model"} Cost
          </span>
          <div className="p-1.5 rounded-lg bg-indigo-600 text-white shadow-xs">
            <Zap className="w-4 h-4" />
          </div>
        </div>
        <div className="text-3xl font-extrabold tracking-tight text-indigo-950 dark:text-white mt-1">
          {breakdown && breakdown.estimatedTotal !== null
            ? formatCurrency(breakdown.estimatedTotal)
            : "Unavailable"}
        </div>
        <p className="text-xs text-indigo-600/80 dark:text-indigo-300/80 mt-1 truncate font-mono">
          {selectedModel?.modelId || "Select a model below"}
        </p>
      </div>

      {/* Cheapest Verified Model Card */}
      <div className="glass-panel p-4 rounded-xl border border-emerald-200/70 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/30 to-transparent dark:from-emerald-950/20">
        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
          <span className="text-xs font-semibold">Cheapest Paid/Verified</span>
          <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-emerald-800 dark:text-emerald-300">
          {cheapestModel ? formatCurrency(cheapestModel.cost) : "—"}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
          {cheapestModel ? `${cheapestModel.model.modelName} (${cheapestModel.model.provider})` : "—"}
        </p>
      </div>
    </div>
  );
};
