"use client";

import React from "react";
import { ModelPricing } from "@/types/pricing";
import { CalculatorInputs, calculateCost } from "@/lib/calculator";
import { formatCurrency } from "@/lib/utils";
import { CheckCircle2, ArrowLeftRight, Check, Zap } from "lucide-react";

interface MultiModelComparisonProps {
  models: ModelPricing[];
  inputs: CalculatorInputs;
  activeModel: ModelPricing;
  onSelectActiveModel: (model: ModelPricing) => void;
  onChangeModelSlot: (slotIndex: number) => void;
}

export const MultiModelComparison: React.FC<MultiModelComparisonProps> = ({
  models,
  inputs,
  activeModel,
  onSelectActiveModel,
  onChangeModelSlot,
}) => {
  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Zap className="w-4 h-4 text-indigo-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            4-Model Side-by-Side Comparison
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Click a card to inspect its cost chart
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {models.map((model, index) => {
          const costResult = calculateCost(inputs, model);
          const isActive =
            activeModel.modelId === model.modelId &&
            activeModel.provider === model.provider;

          return (
            <div
              key={`${model.provider}-${model.modelId}-${index}`}
              role="button"
              tabIndex={0}
              onClick={() => onSelectActiveModel(model)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectActiveModel(model);
                }
              }}
              aria-label={`Select ${model.modelName} for cost breakdown chart`}
              className={`glass-panel p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                isActive
                  ? "border-indigo-500 ring-2 ring-indigo-500/40 bg-indigo-50/20 dark:bg-indigo-950/25 shadow-lg"
                  : "border-slate-200/60 dark:border-slate-800/60 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md"
              }`}
            >
              {/* Header Badges */}
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {model.provider}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                        model.sourceType === "aggregator"
                          ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                          : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                      }`}
                      title={model.sourceType === "aggregator" ? "OpenRouter Live Feed" : "Official Snapshot"}
                    >
                      {model.sourceType === "aggregator" ? "Live Feed" : "Official"}
                    </span>
                    {model.sourceType === "official" && (
                      <span title="Official Provider Rate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline" />
                      </span>
                    )}
                  </div>

                  {isActive && (
                    <span className="flex items-center space-x-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-100/70 dark:bg-indigo-900/50 px-2 py-0.5 rounded-full border border-indigo-300 dark:border-indigo-700">
                      <Check className="w-3 h-3" />
                      <span>Active for Chart</span>
                    </span>
                  )}
                </div>

                {/* Model Title */}
                <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate" title={model.modelName}>
                  {model.modelName}
                </h3>
                <p className="text-[11px] font-mono text-slate-400 truncate mb-3" title={model.modelId}>
                  {model.modelId}
                </p>

                {/* Live Calculated Total Cost */}
                <div className="p-3 rounded-xl bg-slate-100/60 dark:bg-slate-900/50 border border-slate-200/50 dark:border-slate-800/50 mb-3">
                  <div className="flex items-center justify-between gap-1 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
                    <span>Total Estimated Cost</span>
                    {costResult.longContextApplied && (
                      <span
                        className="normal-case tracking-normal px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                        title={`Prompts of ${model.longContext?.minPromptTokens.toLocaleString()}+ tokens are billed at this model's long-context rate`}
                      >
                        Long-context rate
                      </span>
                    )}
                  </div>
                  <div className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5">
                    {costResult.estimatedTotal !== null
                      ? formatCurrency(costResult.estimatedTotal)
                      : "Unavailable"}
                  </div>
                </div>

                {/* Breakdown Costs */}
                <div className="space-y-1.5 text-xs mb-3 p-2.5 rounded-xl bg-slate-50/50 dark:bg-slate-800/20 border border-slate-200/40 dark:border-slate-800/40">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Cost Breakdown
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                    <span>Normal Input:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {formatCurrency(costResult.normalInputCost)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                    <span>Cache Read:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {formatCurrency(costResult.cachedInputCost)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                    <span>Output:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {formatCurrency(costResult.outputCost)}
                    </span>
                  </div>
                </div>

                {/* Unit Rates per 1M */}
                <div className="space-y-1 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/40 dark:border-slate-800/40 pt-2 mb-4">
                  <div className="flex justify-between">
                    <span>Prompt / 1M:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {formatCurrency(model.inputPricePerMillion)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Output / 1M:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {formatCurrency(model.outputPricePerMillion)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cache Read / 1M:</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {model.cachedInputPricePerMillion !== null
                        ? formatCurrency(model.cachedInputPricePerMillion)
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Change Model Button */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeModelSlot(index);
                }}
                className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800/80 dark:hover:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-semibold text-xs border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 flex items-center justify-center space-x-1.5 transition-colors shadow-2xs"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Change Model</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
