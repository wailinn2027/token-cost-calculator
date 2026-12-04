"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import { useHydrated } from "@/lib/useHydrated";
import { ModelKey, decodeShareState, encodeShareState, hasShareState } from "@/lib/shareState";
import { Header } from "@/components/Header";
import { SummaryCards } from "@/components/SummaryCards";
import { CalculatorPanel } from "@/components/CalculatorPanel";
import { MultiModelComparison } from "@/components/MultiModelComparison";
import { ModelSelectorModal } from "@/components/ModelSelectorModal";
import { CostBreakdownChart } from "@/components/CostBreakdownChart";
import { BudgetPlanner } from "@/components/BudgetPlanner";
import { Methodology } from "@/components/Methodology";
import { ModelTable } from "@/components/ModelTable";
import { SourcesModal } from "@/components/SourcesModal";
import {
  CalculatorInputs,
  DEFAULT_CALCULATOR_INPUTS,
  calculateCost,
  sanitizeInputs,
} from "@/lib/calculator";
import { ModelPricing, PricingCatalogue } from "@/types/pricing";
import { OFFICIAL_MODELS_SNAPSHOT, OFFICIAL_PROVIDER_SOURCES } from "@/lib/pricing/officialSnapshot";
import { Calculator, AlertTriangle, Copy, Check, Link2, PieChart, Wallet, Table2 } from "lucide-react";

type DetailTab = "breakdown" | "budget" | "models";

const DETAIL_TABS: Array<{ id: DetailTab; label: string; Icon: typeof PieChart }> = [
  { id: "breakdown", label: "Cost breakdown", Icon: PieChart },
  { id: "budget", label: "Budget planner", Icon: Wallet },
  { id: "models", label: "All models", Icon: Table2 },
];

const INPUTS_STORAGE_KEY = "tokenlens_inputs";

function loadSavedInputs(): CalculatorInputs {
  try {
    const saved = localStorage.getItem(INPUTS_STORAGE_KEY);
    return saved ? sanitizeInputs(JSON.parse(saved)) : DEFAULT_CALCULATOR_INPUTS;
  } catch {
    return DEFAULT_CALCULATOR_INPUTS;
  }
}

// Once the visitor changes anything, the shared link in the address bar no
// longer matches what is on screen, so drop it.
function clearShareQuery() {
  if (hasShareState(window.location.search)) {
    window.history.replaceState(null, "", window.location.pathname);
  }
}

type CatalogueResult =
  | { ok: true; data: PricingCatalogue }
  | { ok: false; error: string };

async function requestCatalogue(): Promise<CatalogueResult> {
  try {
    const res = await fetch("/api/pricing");
    if (!res.ok) {
      return { ok: false, error: "Live prices unavailable — using verified snapshot." };
    }
    return { ok: true, data: (await res.json()) as PricingCatalogue };
  } catch (err) {
    console.error("Failed to load live catalogue:", err);
    return {
      ok: false,
      error: "Live prices unavailable — network error or rate limit. Using verified snapshot.",
    };
  }
}

const DEFAULT_SELECTED_KEY: ModelKey = {
  provider: OFFICIAL_MODELS_SNAPSHOT[0].provider,
  modelId: OFFICIAL_MODELS_SNAPSHOT[0].modelId,
};

const DEFAULT_COMPARED_KEYS: ModelKey[] = [
  { provider: "OpenAI", modelId: "gpt-6.2-sol" },
  { provider: "Anthropic", modelId: "claude-sonnet-5-5" },
  { provider: "Google", modelId: "gemini-4-hydrogen" },
  { provider: "DeepSeek", modelId: "deepseek-v4-pro" },
];

const keyOf = (m: ModelPricing): ModelKey => ({ provider: m.provider, modelId: m.modelId });

function findModel(models: ModelPricing[], key: ModelKey): ModelPricing | undefined {
  return models.find((m) => m.provider === key.provider && m.modelId === key.modelId);
}

export default function Home() {
  // Server render and hydration use the defaults. Once hydrated, a shared
  // link in the URL wins over inputs saved in localStorage. Edits are kept in
  // state and saved as they happen.
  const hydrated = useHydrated();
  const sharedState = useMemo(
    () => (hydrated ? decodeShareState(window.location.search) : null),
    [hydrated]
  );
  const savedInputs = useMemo(
    () => (hydrated ? sharedState?.inputs ?? loadSavedInputs() : DEFAULT_CALCULATOR_INPUTS),
    [hydrated, sharedState]
  );
  const [editedInputs, setEditedInputs] = useState<CalculatorInputs | null>(null);
  const inputs = editedInputs ?? savedInputs;

  const setInputs = useCallback((next: CalculatorInputs) => {
    setEditedInputs(next);
    clearShareQuery();
    try {
      localStorage.setItem(INPUTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be full or blocked; calculator still works in-session.
    }
  }, []);

  // Pricing catalogue state
  const [catalogue, setCatalogue] = useState<PricingCatalogue>({
    models: OFFICIAL_MODELS_SNAPSHOT,
    lastRefreshed: OFFICIAL_PROVIDER_SOURCES.OpenAI.verifiedAt,
    isFallback: false,
    sources: [],
    sourceMode: "P",
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSourcesOpen, setIsSourcesOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("breakdown");
  const [liveError, setLiveError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "failed">("idle");

  // Models are tracked by provider + ID and looked up in the current
  // catalogue, so a refresh picks up fresh prices automatically.
  const [chosenSelectedKey, setChosenSelectedKey] = useState<ModelKey | null>(null);
  const [chosenComparedKeys, setChosenComparedKeys] = useState<ModelKey[] | null>(null);
  const [selectorSlot, setSelectorSlot] = useState<number | null>(null);

  const selectedKey = chosenSelectedKey ?? sharedState?.selected ?? DEFAULT_SELECTED_KEY;
  const comparedKeys = chosenComparedKeys ?? sharedState?.compared ?? DEFAULT_COMPARED_KEYS;

  const selectedModel = useMemo(
    () => findModel(catalogue.models, selectedKey) ?? OFFICIAL_MODELS_SNAPSHOT[0],
    [catalogue.models, selectedKey]
  );
  const comparedModels = useMemo(
    () =>
      comparedKeys.map(
        (key, i) =>
          findModel(catalogue.models, key) ??
          findModel(OFFICIAL_MODELS_SNAPSHOT, DEFAULT_COMPARED_KEYS[i]) ??
          OFFICIAL_MODELS_SNAPSHOT[0]
      ),
    [catalogue.models, comparedKeys]
  );

  const setSelectedModel = (model: ModelPricing) => {
    setChosenSelectedKey(keyOf(model));
    clearShareQuery();
  };

  const setComparedSlot = (slotIndex: number, model: ModelPricing) => {
    setChosenComparedKeys(comparedKeys.map((k, i) => (i === slotIndex ? keyOf(model) : k)));
    clearShareQuery();
  };

  // Fetch catalogue from /api/pricing. The server caches and revalidates
  // upstream prices itself, so visitors can never force an upstream fetch.
  const applyCatalogueResult = useCallback((result: CatalogueResult) => {
    if (result.ok) {
      const data = result.data;
      setCatalogue(data);
      setLiveError(null);
    } else {
      setLiveError(result.error);
    }
    setIsLoading(false);
  }, []);

  const loadCatalogue = () => {
    setIsLoading(true);
    setLiveError(null);
    requestCatalogue().then(applyCatalogueResult);
  };

  useEffect(() => {
    requestCatalogue().then(applyCatalogueResult);
  }, [applyCatalogueResult]);

  // Compute breakdown for selected model
  const currentBreakdown = useMemo(() => {
    return calculateCost(inputs, selectedModel);
  }, [inputs, selectedModel]);

  // Pre-filter candidate verified models to avoid scanning 200+ models on every slider tick
  const verifiedPaidCandidates = useMemo(() => {
    return catalogue.models.filter(
      (m) => m.pricingType === "paid" && m.sourceType === "official" && m.inputPricePerMillion !== null
    );
  }, [catalogue.models]);

  // Find cheapest paid verified model efficiently
  const cheapestModel = useMemo(() => {
    let cheapest: { model: ModelPricing; cost: number } | null = null;
    for (const m of verifiedPaidCandidates) {
      const res = calculateCost(inputs, m);
      if (res.estimatedTotal !== null && res.estimatedTotal > 0) {
        if (!cheapest || res.estimatedTotal < cheapest.cost) {
          cheapest = { model: m, cost: res.estimatedTotal };
        }
      }
    }
    return cheapest;
  }, [verifiedPaidCandidates, inputs]);

  const getShareUrl = () => {
    const query = encodeShareState({
      inputs,
      selected: keyOf(selectedModel),
      compared: comparedModels.map(keyOf),
    });
    return `${window.location.origin}${window.location.pathname}?${query}`;
  };

  const handleShareLink = async () => {
    try {
      await navigator.clipboard.writeText(getShareUrl());
      setShareStatus("copied");
    } catch {
      setShareStatus("failed");
    }
    setTimeout(() => setShareStatus("idle"), 2500);
  };

  const handleCopySummary = async () => {
    const u = inputs.requestUsage;
    const usageLine =
      inputs.usageMode === "requests"
        ? `Usage: ${u.requestsPerDay.toLocaleString()} requests/day × (${u.inputTokensPerRequest.toLocaleString()} in + ${u.outputTokensPerRequest.toLocaleString()} out tokens) for ${u.days} days
`
        : "";
    const costText = currentBreakdown.estimatedTotal !== null ? `$${currentBreakdown.estimatedTotal.toFixed(2)}` : "Unavailable";
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const batchApplies =
      inputs.useBatchDiscount && selectedModel.supportsBatch && !!selectedModel.batchDiscountPercentage;
    const batchText = batchApplies
      ? `Yes (${selectedModel.batchDiscountPercentage}% off)`
      : inputs.useBatchDiscount
        ? "Requested, not supported by this model"
        : "No";
    const text = `Token Cost Calculator — Estimate Summary:
Model: ${selectedModel.modelName} (${selectedModel.provider})
${usageLine}Total Tokens: ${(inputs.totalTokens / 1_000_000).toFixed(1)}M (${Math.round(inputs.inputRatio * 10) / 10}% input / ${Math.round((100 - inputs.inputRatio) * 10) / 10}% output)
Cache Hit Rate: ${inputs.cacheHitRate}% | Cache Write Rate: ${inputs.cacheWriteRate}%
Extra Overhead: +${inputs.extraUsagePercent}% | Batch Mode: ${batchText}
Estimated Total Cost: ${costText}
Open this estimate: ${getShareUrl()}
Generated via Token Cost Calculator (${siteUrl})`;

    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
    setTimeout(() => setCopyStatus("idle"), 2500);
  };

  const handleSelectModelForSlot = (slotIndex: number, newModel: ModelPricing) => {
    setComparedSlot(slotIndex, newModel);
    // Set replaced model as selectedModel as well so user immediately sees detailed chart
    setSelectedModel(newModel);
  };

  const activeSourceMode = catalogue.sourceMode || "P";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0b0d14] text-slate-800 dark:text-slate-100 transition-colors">
      {/* Header */}
      <Header
        catalogue={catalogue}
        isLoading={isLoading}
        onRefresh={() => loadCatalogue()}
        onOpenSources={() => setIsSourcesOpen(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6">
        {/* Live fetch error alert if applicable */}
        {liveError && !catalogue.isFallback && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{liveError}</span>
            </div>
            <button
              onClick={() => loadCatalogue()}
              className="underline hover:text-amber-900 dark:hover:text-amber-200"
            >
              Retry
            </button>
          </div>
        )}

        {/* Stale or Fallback Alert if applicable */}
        {catalogue.isFallback && (
          <div className="mb-6 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                <strong>Fallback Snapshot Active:</strong> OpenRouter live feed was unavailable or rate-limited. Calculator is using verified official provider snapshots.
              </span>
            </div>
            <button
              onClick={() => loadCatalogue()}
              className="underline hover:text-amber-900 dark:hover:text-amber-200"
            >
              Retry
            </button>
          </div>
        )}

        {/* Summary Metric Cards */}
        <SummaryCards
          breakdown={currentBreakdown}
          selectedModel={selectedModel}
          cheapestModel={cheapestModel}
        />

        {/* Estimate actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-4 h-4 text-indigo-500" />
            Your usage
          </h2>
          <div className="flex flex-wrap items-center gap-2">
          {/* Share Link Action */}
          <button
            onClick={handleShareLink}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-medium transition shadow-2xs"
            title="Copy a link that opens this exact estimate"
            aria-live="polite"
          >
            {shareStatus === "copied" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Link copied!</span>
              </>
            ) : shareStatus === "failed" ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-amber-600 dark:text-amber-400 font-semibold">Copy blocked by browser</span>
              </>
            ) : (
              <>
                <Link2 className="w-3.5 h-3.5" />
                <span>Share link</span>
              </>
            )}
          </button>

          {/* Copy Summary Action */}
          <button
            onClick={handleCopySummary}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition shadow-2xs"
            title="Copy estimate summary to clipboard"
            aria-live="polite"
          >
            {copyStatus === "copied" ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Copied Summary!</span>
              </>
            ) : copyStatus === "failed" ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-amber-600 dark:text-amber-400 font-semibold">Copy blocked by browser</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Copy Summary</span>
              </>
            )}
          </button>
          </div>

        </div>

        {/* Interactive Calculator Controls */}
        <CalculatorPanel
          inputs={inputs}
          breakdown={currentBreakdown}
          onChange={setInputs}
        />

        {/* 4-Model Side-by-Side Comparison */}
        <MultiModelComparison
          models={comparedModels}
          inputs={inputs}
          activeModel={selectedModel}
          onSelectActiveModel={(model) => setSelectedModel(model)}
          onChangeModelSlot={(slotIndex) => setSelectorSlot(slotIndex)}
        />

        {/* Detail views */}
        <div
          role="tablist"
          aria-label="Detail views"
          className="flex flex-wrap items-center gap-1.5 mb-4 border-b border-slate-200/50 dark:border-slate-800/50 pb-2"
        >
          {DETAIL_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              aria-controls={`panel-${id}`}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
          {activeTab === "breakdown" && (
            <CostBreakdownChart
              breakdown={currentBreakdown}
              modelName={selectedModel.modelName}
            />
          )}
          {activeTab === "budget" && (
            <BudgetPlanner
              inputs={inputs}
              comparedModels={comparedModels}
              allModels={catalogue.models}
              onSelectModel={(model) => {
                setSelectedModel(model);
                setActiveTab("breakdown");
              }}
            />
          )}
          {activeTab === "models" && (
            <ModelTable
              models={catalogue.models}
              inputs={inputs}
              selectedModel={selectedModel}
              onSelectModel={(model) => setSelectedModel(model)}
            />
          )}
        </div>
      </main>

      {/* Model Selector Modal for Changing Slots */}
      <ModelSelectorModal
        isOpen={selectorSlot !== null}
        onClose={() => setSelectorSlot(null)}
        allModels={catalogue.models}
        inputs={inputs}
        slotIndex={selectorSlot}
        currentModel={selectorSlot !== null ? comparedModels[selectorSlot] : null}
        onSelectModel={handleSelectModelForSlot}
        sourceMode={activeSourceMode}
      />

      {/* Sources & Transparency Modal */}
      <SourcesModal
        isOpen={isSourcesOpen}
        onClose={() => setIsSourcesOpen(false)}
        sources={catalogue.sources}
        onRefresh={() => loadCatalogue()}
        isRefreshing={isLoading}
        sourceMode={activeSourceMode}
      />

      {/* Footer */}
      <Methodology />

      <footer
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        className="w-full border-t border-slate-200/40 dark:border-slate-800/40 pt-5 text-center text-xs text-slate-500 dark:text-slate-400"
      >
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-left sm:text-left space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Token Cost Calculator • Transparent AI token cost calculator with verified live pricing
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Legal Disclaimer: Calculations and estimates are for informational planning purposes only and do not constitute official billing. Provider rates, context windows, and terms are subject to change without notice.
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <a
              href="#methodology"
              onClick={() => document.querySelector<HTMLDetailsElement>("#methodology details")?.setAttribute("open", "")}
              className="text-indigo-600 dark:text-indigo-400 hover:underline text-xs font-medium"
            >
              How it&apos;s calculated
            </a>
            <button
              onClick={() => setIsSourcesOpen(true)}
              className="text-indigo-600 dark:text-indigo-400 hover:underline text-xs font-medium"
            >
              View pricing sources ({catalogue.sources.length})
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
