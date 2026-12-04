"use client";

import React, { useState, useMemo } from "react";
import { ModelPricing } from "@/types/pricing";
import { CalculatorInputs, calculateCost } from "@/lib/calculator";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  Search,
  CheckCircle2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Eye,
  Wrench,
  Percent,
  Download,
  ShieldAlert,
} from "lucide-react";
import { buildModelCostCsv, downloadCsv } from "@/lib/csv";

const PAGE_SIZE = 20;

interface ModelTableProps {
  models: ModelPricing[];
  inputs: CalculatorInputs;
  selectedModel: ModelPricing | null;
  onSelectModel: (model: ModelPricing) => void;
}

export const ModelTable: React.FC<ModelTableProps> = ({
  models,
  inputs,
  selectedModel,
  onSelectModel,
}) => {
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "free" | "paid">("all");
  const [filterVision, setFilterVision] = useState(false);
  const [filterTools, setFilterTools] = useState(false);
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"totalCost" | "inputPrice" | "outputPrice" | "freshness">("totalCost");
  const [expandedModelId, setExpandedModelId] = useState<string | null>(null);

  // Extract distinct providers
  const providers = useMemo(() => {
    const set = new Set<string>();
    models.forEach((m) => set.add(m.provider));
    return Array.from(set).sort();
  }, [models]);

  // Compute calculated costs and filter
  const processedModels = useMemo(() => {
    return models
      .map((model) => {
        const costResult = calculateCost(inputs, model);
        return {
          model,
          costResult,
        };
      })
      .filter(({ model }) => {
        // Search
        if (search) {
          const q = search.toLowerCase();
          const matchName = model.modelName.toLowerCase().includes(q);
          const matchId = model.modelId.toLowerCase().includes(q);
          const matchProv = model.provider.toLowerCase().includes(q);
          if (!matchName && !matchId && !matchProv) return false;
        }

        // Provider
        if (providerFilter !== "all" && model.provider !== providerFilter) {
          return false;
        }

        // Type
        if (typeFilter === "free" && model.pricingType !== "free") return false;
        if (typeFilter === "paid" && model.pricingType !== "paid") return false;

        // Modalities
        if (filterVision && !model.supportsVision) return false;
        if (filterTools && !model.supportsTools) return false;

        // Verified only
        if (filterVerifiedOnly && model.sourceType !== "official") return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "totalCost") {
          const costA = a.costResult.estimatedTotal;
          const costB = b.costResult.estimatedTotal;
          if (costA === null && costB === null) return 0;
          if (costA === null) return 1;
          if (costB === null) return -1;
          return costA - costB;
        }
        if (sortBy === "inputPrice") {
          const pA = a.model.inputPricePerMillion;
          const pB = b.model.inputPricePerMillion;
          if (pA === null && pB === null) return 0;
          if (pA === null) return 1;
          if (pB === null) return -1;
          return pA - pB;
        }
        if (sortBy === "outputPrice") {
          const pA = a.model.outputPricePerMillion;
          const pB = b.model.outputPricePerMillion;
          if (pA === null && pB === null) return 0;
          if (pA === null) return 1;
          if (pB === null) return -1;
          return pA - pB;
        }
        if (sortBy === "freshness") {
          return new Date(b.model.fetchedAt).getTime() - new Date(a.model.fetchedAt).getTime();
        }
        return 0;
      });
  }, [
    models,
    inputs,
    search,
    providerFilter,
    typeFilter,
    filterVision,
    filterTools,
    filterVerifiedOnly,
    sortBy,
  ]);

  // Pagination: rendering all ~500 catalogue rows made the page tens of
  // thousands of pixels tall. The page resets to 1 whenever filters change.
  const filterKey = JSON.stringify([search, providerFilter, typeFilter, filterVision, filterTools, filterVerifiedOnly, sortBy]);
  const [pageState, setPageState] = useState({ key: filterKey, page: 0 });
  const pageCount = Math.max(1, Math.ceil(processedModels.length / PAGE_SIZE));
  const page = pageState.key === filterKey ? Math.min(pageState.page, pageCount - 1) : 0;
  const goToPage = (next: number) =>
    setPageState({ key: filterKey, page: Math.min(Math.max(0, next), pageCount - 1) });
  const pageModels = processedModels.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedModelId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 mb-8 space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Model Pricing & Cost Comparison
            </h3>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `token-costs-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildModelCostCsv(processedModels)
                )
              }
              disabled={processedModels.length === 0}
              title="Download the filtered models and their estimated cost as CSV"
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Showing {processedModels.length} of {models.length} models with verified pricing
          </p>
        </div>

        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search model or provider..."
            className="glass-input w-full pl-9 pr-3 py-1.5 text-xs rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

          {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/40 dark:border-slate-800/40 text-xs">
        {/* Provider Filter */}
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className="glass-input px-2.5 py-1 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none"
        >
          <option value="all">All Providers</option>
          {providers.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {/* Pricing Type Filter */}
        <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100/60 dark:bg-slate-900/40">
          <button
            onClick={() => setTypeFilter("all")}
            className={`px-2 py-0.5 rounded-md font-medium transition ${
              typeFilter === "all"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setTypeFilter("paid")}
            className={`px-2 py-0.5 rounded-md font-medium transition ${
              typeFilter === "paid"
                ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Paid
          </button>
          <button
            onClick={() => setTypeFilter("free")}
            className={`px-2 py-0.5 rounded-md font-medium transition ${
              typeFilter === "free"
                ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Free
          </button>
        </div>

        {/* Capability Toggles */}
        <button
          onClick={() => setFilterVision(!filterVision)}
          className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg border transition ${
            filterVision
              ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-medium"
              : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Vision</span>
        </button>

        <button
          onClick={() => setFilterTools(!filterTools)}
          className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg border transition ${
            filterTools
              ? "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-medium"
              : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          <span>Tools</span>
        </button>

        <button
          onClick={() => setFilterVerifiedOnly(!filterVerifiedOnly)}
          className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg border transition ${
            filterVerifiedOnly
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-medium"
              : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400"
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Official Only</span>
        </button>

        {/* Sort Dropdown */}
        <div className="ml-auto flex items-center space-x-1 text-slate-500">
          <span>Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              const next = e.target.value;
              if (
                next === "totalCost" ||
                next === "inputPrice" ||
                next === "outputPrice" ||
                next === "freshness"
              ) {
                setSortBy(next);
              }
            }}
            className="glass-input px-2 py-1 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="totalCost">Lowest Total Cost</option>
            <option value="inputPrice">Lowest Input Price</option>
            <option value="outputPrice">Lowest Output Price</option>
            <option value="freshness">Most Recently Verified</option>
          </select>
        </div>
      </div>

      {typeFilter === "free" && (
        <div className="grid gap-3 md:grid-cols-2 text-[11px] text-slate-600 dark:text-slate-400">
          <p className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              $0 token rate is not unlimited
            </span>
            You are not billed per token, but free tiers usually cap requests per minute or per day, and free
            listings on aggregators can end without notice.
          </p>
          <p className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20">
            <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-0.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              Open weights vs hosted API
            </span>
            An open-weight model is only free where a host offers $0 inference, or on your own hardware, where you
            pay for the compute instead.
          </p>
        </div>
      )}

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-3">
        {pageModels.map(({ model, costResult }) => {
          const isSelected = selectedModel?.modelId === model.modelId;
          const isExpanded = expandedModelId === model.modelId;

          return (
            <div
              key={`mobile-${model.provider}-${model.modelId}`}
              onClick={() => onSelectModel(model)}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                isSelected
                  ? "bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800"
                  : "bg-white/40 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30"
              }`}
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white flex items-center space-x-1.5 flex-wrap">
                    <span>{model.modelName}</span>
                    {model.pricingType === "free" && (
                      <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold">
                        FREE
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    {model.modelId}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-[10px] uppercase font-semibold text-slate-400">
                    Est. Cost
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">
                    {costResult.estimatedTotal !== null ? (
                      formatCurrency(costResult.estimatedTotal)
                    ) : (
                      <span className="text-xs text-slate-400 font-medium">Unavailable</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Provider & Source Badges */}
              <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                <span className="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {model.provider}
                </span>
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                    model.sourceType === "aggregator"
                      ? "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                  }`}
                >
                  {model.sourceType === "aggregator" ? "Live Feed" : "Official Snapshot"}
                </span>
                {model.sourceType === "official" && (
                  <span title="Official Provider Rate">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 inline" />
                  </span>
                )}
              </div>

              {/* Price Rates */}
              <div className="grid grid-cols-3 gap-2 py-2 px-2.5 rounded-lg bg-slate-100/60 dark:bg-slate-800/40 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">Prompt / 1M</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatCurrency(model.inputPricePerMillion)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Cached / 1M</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {model.cachedInputPricePerMillion !== null
                      ? formatCurrency(model.cachedInputPricePerMillion)
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Output / 1M</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatCurrency(model.outputPricePerMillion)}
                  </div>
                </div>
              </div>

              {/* Expand Toggle */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                  {isSelected ? "✓ Active Selected Model" : "Tap to select model"}
                </span>
                <button
                  onClick={(e) => toggleExpand(model.modelId, e)}
                  aria-label="Toggle model details"
                  className="flex items-center space-x-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 p-1"
                >
                  <span>{isExpanded ? "Hide Details" : "Specs & Source"}</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Mobile Expanded Details */}
              {isExpanded && (
                <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/50 space-y-2 text-xs">
                  <div className="space-y-1 p-2.5 rounded-lg bg-white/70 dark:bg-slate-800/60">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">Cost Breakdown</div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Normal Input:</span>
                      <span>{formatCurrency(costResult.normalInputCost)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Cached Read:</span>
                      <span>{formatCurrency(costResult.cachedInputCost)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Output:</span>
                      <span>{formatCurrency(costResult.outputCost)}</span>
                    </div>
                  </div>

                  <div className="space-y-1 p-2.5 rounded-lg bg-white/70 dark:bg-slate-800/60">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">Specs & Verification</div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Context Window:</span>
                      <span>{model.contextLength ? formatNumber(model.contextLength) : "Unknown"} tokens</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Vision Support:</span>
                      <span>{model.supportsVision ? "Yes" : "No"}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Function Calling:</span>
                      <span>{model.supportsTools ? "Yes" : "No"}</span>
                    </div>
                    <div className="pt-1.5">
                      <a
                        href={model.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 font-medium"
                      >
                        <span>Source Documentation</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop 7-Column Table (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200/50 dark:border-slate-800/50">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100/50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 font-medium border-b border-slate-200/50 dark:border-slate-800/50">
            <tr>
              <th className="py-2.5 px-3">Model</th>
              <th className="py-2.5 px-3">Provider</th>
              <th className="py-2.5 px-3">Input / 1M</th>
              <th className="py-2.5 px-3">Cached / 1M</th>
              <th className="py-2.5 px-3">Output / 1M</th>
              <th className="py-2.5 px-3 text-right">Estimated Cost</th>
              <th className="py-2.5 px-3 text-center">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/40 dark:divide-slate-800/40">
            {pageModels.map(({ model, costResult }) => {
              const isSelected = selectedModel?.modelId === model.modelId;
              const isExpanded = expandedModelId === model.modelId;

              return (
                <React.Fragment key={`${model.provider}-${model.modelId}`}>
                  <tr
                    onClick={() => onSelectModel(model)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-indigo-50/60 dark:bg-indigo-950/30 font-medium"
                        : "hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center space-x-2">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center space-x-1.5">
                            <span>{model.modelName}</span>
                            {model.pricingType === "free" && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-bold">
                                FREE
                              </span>
                            )}
                            {model.supportsBatch && (
                              <span className="text-[10px] px-1 py-0.2 rounded bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300" title="Supports Batch API discount">
                                <Percent className="w-2.5 h-2.5 inline" /> Batch
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            {model.modelId}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {model.provider}
                        </span>
                        {model.sourceType === "official" && (
                          <span title="Official Provider Rate">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          </span>
                        )}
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
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      {formatCurrency(model.inputPricePerMillion)}
                    </td>

                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                      {model.cachedInputPricePerMillion !== null
                        ? formatCurrency(model.cachedInputPricePerMillion)
                        : "—"}
                    </td>

                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      {formatCurrency(model.outputPricePerMillion)}
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      {costResult.estimatedTotal !== null ? (
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(costResult.estimatedTotal)}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-medium">Unavailable</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={(e) => toggleExpand(model.modelId, e)}
                        aria-label={`${isExpanded ? "Hide" : "Show"} details for ${model.modelName}`}
                        aria-expanded={isExpanded}
                        className="p-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-700/50 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                  </tr>

                  {/* Expandable Model Details */}
                  {isExpanded && (
                    <tr className="bg-slate-50/80 dark:bg-slate-900/60">
                      <td colSpan={7} className="p-4 space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          {/* Cost Breakdown */}
                          <div className="space-y-1.5 p-3 rounded-lg bg-white/70 dark:bg-slate-800/60 border border-slate-200/50 dark:border-slate-700/50">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Estimated Cost Breakdown
                            </span>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Normal Input:</span>
                              <span>{formatCurrency(costResult.normalInputCost)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Cached Read:</span>
                              <span>{formatCurrency(costResult.cachedInputCost)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Cache Write:</span>
                              <span>{formatCurrency(costResult.cacheWriteCost)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Output:</span>
                              <span>{formatCurrency(costResult.outputCost)}</span>
                            </div>
                            {costResult.batchDiscountApplied > 0 && (
                              <div className="flex justify-between text-emerald-600 font-medium">
                                <span>Batch Discount:</span>
                                <span>-{formatCurrency(costResult.batchDiscountApplied)}</span>
                              </div>
                            )}
                          </div>

                          {/* Technical Specs */}
                          <div className="space-y-1.5 p-3 rounded-lg bg-white/70 dark:bg-slate-800/60 border border-slate-200/50 dark:border-slate-700/50">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Capabilities & Context
                            </span>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Context Window:</span>
                              <span>
                                {model.contextLength ? formatNumber(model.contextLength) : "Unknown"} tokens
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Vision Support:</span>
                              <span>{model.supportsVision ? "Yes" : "No"}</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Tool / Function Calling:</span>
                              <span>{model.supportsTools ? "Yes" : "No"}</span>
                            </div>
                            {model.notes && (
                              <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-700">
                                {model.notes}
                              </p>
                            )}
                          </div>

                          {/* Source & Verification */}
                          <div className="space-y-1.5 p-3 rounded-lg bg-white/70 dark:bg-slate-800/60 border border-slate-200/50 dark:border-slate-700/50">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Traceable Pricing Source
                            </span>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Source Type:</span>
                              <span className="capitalize">{model.sourceType} ({model.sourceType === "aggregator" ? "Live Feed" : "Official Snapshot"})</span>
                            </div>
                            <div className="flex justify-between text-slate-600 dark:text-slate-400">
                              <span>Last Verified:</span>
                              <span suppressHydrationWarning>{new Date(model.fetchedAt).toLocaleDateString()}</span>
                            </div>
                            <div className="pt-2">
                              <a
                                href={model.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                              >
                                <span>Official Source Documentation</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {processedModels.length > PAGE_SIZE && (
        <nav
          aria-label="Model table pages"
          className="flex items-center justify-between gap-3 pt-1 text-xs text-slate-600 dark:text-slate-400"
        >
          <span>
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, processedModels.length)} of{" "}
            {processedModels.length} models
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span aria-current="page" className="tabular-nums">
              {page + 1} / {pageCount}
            </span>
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page >= pageCount - 1}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
