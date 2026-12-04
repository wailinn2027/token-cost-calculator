"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ModelPricing } from "@/types/pricing";
import { CalculatorInputs, calculateCost } from "@/lib/calculator";
import { formatCurrency } from "@/lib/utils";
import { Search, X, Check, CheckCircle2, Sparkles, ArrowUpDown, RotateCcw } from "lucide-react";

interface ModelSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  allModels: ModelPricing[];
  inputs: CalculatorInputs;
  slotIndex: number | null;
  currentModel: ModelPricing | null;
  onSelectModel: (slotIndex: number, model: ModelPricing) => void;
  sourceMode?: "A" | "P";
}

const TABS = [
  { id: "all", label: "All Models" },
  { id: "OpenAI", label: "OpenAI" },
  { id: "Anthropic", label: "Anthropic" },
  { id: "Google", label: "Google" },
  { id: "DeepSeek", label: "DeepSeek" },
  { id: "free", label: "Free Models" },
  { id: "others", label: "Other Providers" },
];

type SortOption = "cost_asc" | "input_asc" | "name_asc";

export const ModelSelectorModal: React.FC<ModelSelectorModalProps> = ({
  isOpen,
  onClose,
  allModels,
  inputs,
  slotIndex,
  currentModel,
  onSelectModel,
  sourceMode = "P",
}) => {
  const [search, setSearch] = useState("");
  const [selectedTab, setSelectedTab] = useState("all");
  const [sortBy, setSortBy] = useState<SortOption>("cost_asc");

  // Keyboard navigation & Escape key listener
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const filteredModels = useMemo(() => {
    return allModels
      .filter((model) => {
        // Tab filtering
        if (selectedTab === "free") {
          if (model.pricingType !== "free") return false;
        } else if (selectedTab === "others") {
          const mainProviders = ["OpenAI", "Anthropic", "Google", "DeepSeek"];
          if (mainProviders.includes(model.provider)) return false;
        } else if (selectedTab !== "all") {
          if (model.provider.toLowerCase() !== selectedTab.toLowerCase()) return false;
        }

        // Search filtering
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchName = model.modelName.toLowerCase().includes(q);
          const matchId = model.modelId.toLowerCase().includes(q);
          const matchProvider = model.provider.toLowerCase().includes(q);
          if (!matchName && !matchId && !matchProvider) return false;
        }

        return true;
      })
      .map((model) => {
        const cost = calculateCost(inputs, model);
        return {
          model,
          estimatedTotal: cost.estimatedTotal,
        };
      })
      .sort((a, b) => {
        if (sortBy === "name_asc") {
          return a.model.modelName.localeCompare(b.model.modelName);
        }

        if (sortBy === "input_asc") {
          const aPrice = a.model.inputPricePerMillion;
          const bPrice = b.model.inputPricePerMillion;
          if (aPrice === null && bPrice === null) return 0;
          if (aPrice === null) return 1;
          if (bPrice === null) return -1;
          return aPrice - bPrice;
        }

        // Default: "cost_asc" (Lowest Cost)
        // Models with estimatedTotal === null sort strictly to the bottom
        if (a.estimatedTotal === null && b.estimatedTotal === null) return 0;
        if (a.estimatedTotal === null) return 1;
        if (b.estimatedTotal === null) return -1;
        return a.estimatedTotal - b.estimatedTotal;
      });
  }, [allModels, selectedTab, search, inputs, sortBy]);

  if (!isOpen || slotIndex === null) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="model-selector-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-4xl rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-2xl flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-slate-800/50">
          <div>
            <h3 id="model-selector-modal-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <span>Select Model for Slot #{slotIndex + 1}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
                sourceMode === "A"
                  ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                  : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
              }`}>
                {sourceMode === "A" ? "Live Feed" : "Official Snapshot"}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Current: <span className="font-semibold text-slate-700 dark:text-slate-200">{currentModel?.modelName}</span> ({currentModel?.provider})
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search, Sort & Tabs */}
        <div className="py-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search model name, model ID, or provider..."
                className="glass-input w-full pl-9 pr-3 py-2 text-xs rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                autoFocus
              />
            </div>

            {/* Sort Control */}
            <div className="flex items-center space-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort models"
                className="glass-input text-xs px-2.5 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="cost_asc">Lowest Cost</option>
                <option value="input_asc">Lowest Input Price</option>
                <option value="name_asc">Name A-Z</option>
              </select>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((tab) => {
              const active = selectedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedTab(tab.id)}
                  className={`px-3 py-1 text-xs rounded-lg font-medium transition ${
                    active
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Model List */}
        <div className="overflow-y-auto flex-1 divide-y divide-slate-200/40 dark:divide-slate-800/40 pr-1">
          {filteredModels.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No models found matching your search or filter.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setSelectedTab("all");
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear search / Reset filters</span>
              </button>
            </div>
          ) : (
            filteredModels.map(({ model, estimatedTotal }) => {
              const isSelected =
                currentModel?.modelId === model.modelId &&
                currentModel?.provider === model.provider;

              return (
                <div
                  key={`${model.provider}-${model.modelId}`}
                  className={`py-3 px-3 rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? "bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800"
                      : "hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  {/* Model Meta */}
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-xs text-slate-900 dark:text-white">
                        {model.modelName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                        {model.provider}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          model.sourceType === "aggregator"
                            ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                            : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                        }`}
                        title={model.sourceType === "aggregator" ? "OpenRouter Live Feed" : "Official Snapshot"}
                      >
                        {model.sourceType === "aggregator" ? "Live Feed" : "Official"}
                      </span>
                      {model.sourceType === "official" && (
                        <span title="Official Provider Rate">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        </span>
                      )}
                      {model.pricingType === "free" && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold flex items-center space-x-1">
                          <Sparkles className="w-2.5 h-2.5 inline" />
                          <span>FREE</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {model.modelId}
                    </div>

                    {/* Price rates */}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                      <span>Input: <strong className="text-slate-700 dark:text-slate-300">{formatCurrency(model.inputPricePerMillion)}</strong>/1M</span>
                      <span>Output: <strong className="text-slate-700 dark:text-slate-300">{formatCurrency(model.outputPricePerMillion)}</strong>/1M</span>
                      {model.cachedInputPricePerMillion !== null && (
                        <span>Cached: <strong className="text-slate-700 dark:text-slate-300">{formatCurrency(model.cachedInputPricePerMillion)}</strong>/1M</span>
                      )}
                    </div>
                  </div>

                  {/* Estimated Cost & Action */}
                  <div className="flex items-center justify-between sm:justify-end space-x-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200/40 dark:border-slate-800/40">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                        Estimated Cost
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {estimatedTotal !== null ? (
                          formatCurrency(estimatedTotal)
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                            Unavailable
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        onSelectModel(slotIndex, model);
                        onClose();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition ${
                        isSelected
                          ? "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-default"
                          : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <span>Select Model</span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800/50 flex justify-between items-center text-xs text-slate-400">
          <span>{filteredModels.length} models available</span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
