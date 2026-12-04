"use client";

import React, { useState } from "react";
import { useHydrated } from "@/lib/useHydrated";
import {
  CalculatorInputs,
  CostBreakdown,
  DEFAULT_CALCULATOR_INPUTS,
  UsageMode,
  MAX_TOTAL_TOKENS,
  deriveTotalsFromRequests,
} from "@/lib/calculator";
import { NumberInput } from "./NumberInput";
import { TokenSlider } from "./TokenSlider";
import { RangeSlider } from "./RangeSlider";
import { PresetSegments } from "./PresetSegments";
import { RequestUsageFields } from "./RequestUsageFields";
import { formatTokenCount } from "@/lib/utils";
import { Sliders, Info, Languages, Check } from "lucide-react";

interface CalculatorPanelProps {
  inputs: CalculatorInputs;
  breakdown: CostBreakdown;
  onChange: (newInputs: CalculatorInputs) => void;
}

type TipLang = "en" | "my";
const TIP_LANG_KEY = "tokenlens_tip_lang";

function loadTipLang(): TipLang {
  try {
    if (typeof window === "undefined" || typeof localStorage?.getItem !== "function") {
      return "en";
    }
    return localStorage.getItem(TIP_LANG_KEY) === "my" ? "my" : "en";
  } catch {
    return "en";
  }
}

const HelpTip: React.FC<{ id?: string; en: string; my: string; lang: TipLang }> = ({
  id,
  en,
  my,
  lang,
}) => {
  const text = lang === "my" ? my : en;
  return (
    <span className="relative group inline-flex items-center ml-1.5 align-middle">
      <span
        id={id}
        tabIndex={0}
        role="tooltip"
        aria-label={text}
        className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-100 hover:text-indigo-600 dark:hover:bg-indigo-900/50 dark:hover:text-indigo-300 text-xs font-bold inline-flex items-center justify-center cursor-help transition select-none"
      >
        ?
      </span>
      <span className="absolute bottom-full left-0 sm:left-1/2 sm:-translate-x-1/2 mb-2 hidden group-hover:block group-focus-within:block z-50 w-64 max-w-[min(18rem,calc(100vw-2rem))] p-2.5 rounded-xl bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white dark:text-slate-100 text-xs font-normal leading-relaxed shadow-2xl border border-slate-700/80 pointer-events-none transition-all">
        {text}
        <span className="absolute top-full left-4 sm:left-1/2 sm:-translate-x-1/2 border-4 border-transparent border-t-slate-900/95 dark:border-t-slate-800/95" />
      </span>
    </span>
  );
};

export const CalculatorPanel: React.FC<CalculatorPanelProps> = ({
  inputs,
  breakdown,
  onChange,
}) => {
  // Saved language is read once hydrated; a toggle overrides it.
  const hydrated = useHydrated();
  const [chosenTipLang, setChosenTipLang] = useState<TipLang | null>(null);
  const tipLang: TipLang = chosenTipLang ?? (hydrated ? loadTipLang() : "en");

  const toggleTipLang = () => {
    const next: TipLang = tipLang === "en" ? "my" : "en";
    setChosenTipLang(next);
    try {
      localStorage.setItem(TIP_LANG_KEY, next);
    } catch {
      // preference is best-effort
    }
  };

  const updateField = <K extends keyof CalculatorInputs>(
    key: K,
    value: CalculatorInputs[K]
  ) => {
    onChange({
      ...inputs,
      [key]: value,
    });
  };

  const outputRatio = Math.round((100 - inputs.inputRatio) * 10) / 10;

  const setUsageMode = (mode: UsageMode) => {
    if (mode === inputs.usageMode) return;
    const derived = mode === "requests" ? deriveTotalsFromRequests(inputs.requestUsage) : null;
    onChange({ ...inputs, usageMode: mode, ...(derived ?? {}) });
  };

  const TOKEN_PRESETS = [
    { label: "10M", value: 10_000_000 },
    { label: "50M", value: 50_000_000 },
    { label: "100M", value: 100_000_000 },
    { label: "500M", value: 500_000_000 },
    { label: "1B", value: 1_000_000_000 },
  ];

  return (
    <div className="glass-panel p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 mb-6 space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/50 dark:border-slate-800/50">
        <div className="flex items-center space-x-2">
          <Sliders className="w-4 h-4 text-indigo-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Usage & Cache Controls
          </h2>
        </div>
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={toggleTipLang}
            aria-label={tipLang === "en" ? "Switch help tips to Myanmar" : "Switch help tips to English"}
            title={tipLang === "en" ? "Help tips: English — switch to Myanmar" : "Help tips: Myanmar — switch to English"}
            className="flex items-center space-x-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{tipLang === "en" ? "EN" : "မြန်မာ"}</span>
          </button>
          <button
            onClick={() => onChange(DEFAULT_CALCULATOR_INPUTS)}
            className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Reset to default (100M)
          </button>
        </div>
      </div>

      {/* How usage is entered: one total, or per-request traffic */}
      <div
        role="radiogroup"
        aria-label="How to enter usage"
        className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-xs font-semibold"
      >
        {([
          ["total", "Total tokens"],
          ["requests", "Per request"],
        ] as const).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={inputs.usageMode === mode}
            onClick={() => setUsageMode(mode)}
            className={`px-3 py-1.5 rounded-lg transition ${
              inputs.usageMode === mode
                ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {inputs.usageMode === "requests" ? (
          <RequestUsageFields
            inputs={inputs}
            estimatedTotal={breakdown.estimatedTotal}
            longContextApplied={breakdown.longContextApplied}
            onChange={onChange}
          />
        ) : (
        <>
        {/* Lifetime Tokens Control */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5">
            <label htmlFor="slider-lifetime-tokens" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center whitespace-nowrap">
              <span>Lifetime Tokens</span>
              <HelpTip
                id="tip-lifetime-tokens"
                lang={tipLang}
                en="Total tokens across the project lifetime. Default 100M. The slider goes to 2B; at the end, use its arrows to go higher."
                my="ပရောဂျက်တစ်ခုလုံးအတွက် အသုံးပြုမည့် စုစုပေါင်း Token အရေအတွက် (Default: 100M)။ Slider က 2B အထိပါ။ အဆုံးရောက်ရင် မြှားခလုတ်နဲ့ ထပ်တိုးနိုင်ပါတယ်။"
              />
            </label>
            <PresetSegments
              value={inputs.totalTokens}
              presets={TOKEN_PRESETS}
              onSelect={(v) => updateField("totalTokens", v)}
            />
            <span
              aria-live="polite"
              className="ml-auto shrink-0 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
            >
              {formatTokenCount(inputs.totalTokens)}
            </span>
          </div>
          <TokenSlider
            id="slider-lifetime-tokens"
            describedBy="tip-lifetime-tokens"
            value={inputs.totalTokens}
            onChange={(n) => updateField("totalTokens", n)}
            min={1_000_000}
            max={2_000_000_000}
            hardMax={MAX_TOTAL_TOKENS}
          />
        </div>

        {/* Input / Output Ratio Slider */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label htmlFor="slider-input-ratio" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center">
              <span>Input Ratio:</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400 ml-1">{Math.round(inputs.inputRatio * 10) / 10}%</span>
              <HelpTip
                id="tip-input-ratio"
                lang={tipLang}
                en="Share of total tokens used as prompt input. The remainder is model output."
                my="စုစုပေါင်း Token များအနက် Prompt (Input) အဖြစ် အသုံးပြုမည့် ရာခိုင်နှုန်း။ ကျန်ရာခိုင်နှုန်းသည် AI အဖြေ (Output) ဖြစ်ပါသည်"
              />
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Output: {outputRatio}%
            </span>
          </div>
          <RangeSlider
            id="slider-input-ratio"
            describedBy="tip-input-ratio"
            min={1}
            max={100}
            value={inputs.inputRatio}
            valueText={`${Math.round(inputs.inputRatio)}% input`}
            onChange={(n) => updateField("inputRatio", n)}
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>1%</span>
            <span>Balanced (50%)</span>
            <span>100%</span>
          </div>
        </div>

        </>
        )}

        {/* Cache Hit Slider */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label htmlFor="slider-cache-hit" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center">
              <span>Cache Hit Rate</span>
              <HelpTip
                id="tip-cache-hit"
                lang={tipLang}
                en="Share of input tokens read from prompt cache. Providers typically discount cache reads (often 10–50% of base input price)."
                my="Cache ထဲတွင် သိမ်းပြီးသား Prompt ကို ပြန်ဖတ်သည့် Input Token ရာခိုင်နှုန်း။ Provider အများစုက cache read ကို ဈေးလျှော့ပေးလေ့ရှိပါသည် (များသောအားဖြင့် မူလ input ဈေး၏ 10–50%)"
              />
            </label>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {inputs.cacheHitRate}%
            </span>
          </div>
          <RangeSlider
            id="slider-cache-hit"
            describedBy="tip-cache-hit"
            min={0}
            max={Math.max(0, 100 - inputs.cacheWriteRate)}
            value={inputs.cacheHitRate}
            valueText={`${inputs.cacheHitRate}%`}
            onChange={(n) => updateField("cacheHitRate", Math.min(n, Math.max(0, 100 - inputs.cacheWriteRate)))}
          />
          <p className="text-xs text-slate-400">
            Proportion of input tokens reading prompt cache (Max: {Math.max(0, 100 - inputs.cacheWriteRate)}%)
          </p>
        </div>

        {/* Cache Write Slider */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label htmlFor="slider-cache-write" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center">
              <span>Cache Write Rate</span>
              <HelpTip
                id="tip-cache-write"
                lang={tipLang}
                en="Share of input tokens written to cache so later requests can reuse them."
                my="နောင်တွင် ပြန်အသုံးပြုနိုင်ရန် Cache ထဲ သိမ်းမည့် Input Token ရာခိုင်နှုန်း"
              />
            </label>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {inputs.cacheWriteRate}%
            </span>
          </div>
          <RangeSlider
            id="slider-cache-write"
            describedBy="tip-cache-write"
            min={0}
            max={Math.max(0, 100 - inputs.cacheHitRate)}
            value={inputs.cacheWriteRate}
            valueText={`${inputs.cacheWriteRate}%`}
            onChange={(n) => updateField("cacheWriteRate", Math.min(n, Math.max(0, 100 - inputs.cacheHitRate)))}
          />
          <p className="text-xs text-slate-400">
            Proportion creating or updating cached prompts (Max: {Math.max(0, 100 - inputs.cacheHitRate)}%)
          </p>
        </div>

        {/* Extra Usage Slider (0 - 10%) */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label htmlFor="slider-extra-usage" className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center">
              <span>Extra Usage</span>
              <HelpTip
                id="tip-extra-usage"
                lang={tipLang}
                en="Overhead factor for retries and reasoning tokens (0–10%). Reasoning models bill internal chain-of-thought as output tokens."
                my="Retries နှင့် Reasoning Tokens ကြောင့် ထပ်ဆောင်းကုန်ကျနိုင်သော အပိုရာခိုင်နှုန်း (0–10%)။ Reasoning model များသည် အတွင်းပိုင်း chain-of-thought ကို output token အဖြစ် တွက်ချက်ပါသည်"
              />
            </label>
            <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              +{inputs.extraUsagePercent}%
            </span>
          </div>
          <RangeSlider
            id="slider-extra-usage"
            describedBy="tip-extra-usage"
            min={0}
            max={10}
            step={0.5}
            value={inputs.extraUsagePercent}
            valueText={`+${inputs.extraUsagePercent}%`}
            onChange={(n) => updateField("extraUsagePercent", n)}
          />
          <p className="text-xs text-slate-400">
            Overhead estimation factor (0% – 10%)
          </p>
        </div>

        {/* Additional Charges & Batch Mode */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center">
              <span>Additional Charges (USD)</span>
              <HelpTip
                lang={tipLang}
                en="Non-token charges such as tool calls, web search, or image reading (USD)."
                my="Tools ခေါ်ဆိုမှု၊ Web search၊ ရုပ်ပုံဖတ်ခြင်း စသည့် Token မဟုတ်သော ထပ်ဆောင်းကုန်ကျစရိတ်များ (USD)"
              />
            </label>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">$</span>
            <NumberInput
              inputMode="decimal"
              aria-label="Additional charges in US dollars"
              min={0}
              step={1}
              value={inputs.additionalCharges}
              onValueChange={(n) => updateField("additionalCharges", n)}
              placeholder="0.00"
              className="glass-input w-full pl-2.5 py-1.5 text-xs rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div className="flex items-center space-x-1.5 pt-1">
            <label className="flex items-center space-x-2 cursor-pointer">
              <span className="relative inline-flex shrink-0">
                <input
                  type="checkbox"
                  checked={inputs.useBatchDiscount}
                  onChange={(e) => updateField("useBatchDiscount", e.target.checked)}
                  className="peer appearance-none h-4 w-4 rounded-[5px] border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800/80 checked:bg-indigo-600 checked:border-indigo-600 dark:checked:bg-indigo-500 dark:checked:border-indigo-500 hover:border-indigo-400 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 cursor-pointer"
                />
                <Check
                  aria-hidden="true"
                  strokeWidth={3}
                  className="pointer-events-none absolute inset-0 m-auto w-3 h-3 text-white opacity-0 scale-50 peer-checked:opacity-100 peer-checked:scale-100 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                />
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Batch Mode (50% discount)
              </span>
            </label>
            <HelpTip
              lang={tipLang}
              en="Apply the provider Batch API discount (typically 50% for 24-hour batch jobs) when the model supports it."
              my="Model က Batch ကို ပံ့ပိုးပါက တရားဝင် Batch API လျှော့ဈေး (များသောအားဖြင့် 24-hour batch အတွက် 50%) ကို အသုံးပြုတွက်ချက်ပါမည်"
            />
          </div>
        </div>
      </div>



      {/* Active Distribution Snapshot */}
      <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/40 dark:border-slate-800/40">
        <div className="flex items-center space-x-1">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          <span>Input breakdown:</span>
        </div>
        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
          Normal Input: {(breakdown.normalInputShare * 100).toFixed(1)}%
        </span>
        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
          Cached Read: {(breakdown.cachedShare * 100).toFixed(1)}%
        </span>
        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
          Cache Write: {(breakdown.writeShare * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
};
