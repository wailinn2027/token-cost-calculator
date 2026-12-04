"use client";

import React, { useCallback, useState } from "react";
import { TextCursorInput } from "lucide-react";
import { TokenCounter } from "./TokenCounter";
import { CalculatorInputs, RequestUsage, deriveTotalsFromRequests } from "@/lib/calculator";
import { formatTokenCount } from "@/lib/utils";
import { NumberInput, tokenStep } from "./NumberInput";

interface RequestUsageFieldsProps {
  inputs: CalculatorInputs;
  estimatedTotal: number | null;
  longContextApplied: boolean;
  onChange: (next: CalculatorInputs) => void;
}

// Typical request shapes. Token counts and cache rates are rough starting
// points to edit: how much of each prompt repeats between requests.
const USE_CASE_PRESETS: Array<{
  label: string;
  input: number;
  output: number;
  cacheHit: number;
  cacheWrite: number;
  hint: string;
}> = [
  // System prompt and earlier turns repeat on every message
  { label: "Chatbot", input: 2_000, output: 500, cacheHit: 60, cacheWrite: 10, hint: "System prompt and chat history repeat, so most input is cached." },
  // Retrieved passages change per query; only the instructions repeat
  { label: "RAG search", input: 6_000, output: 400, cacheHit: 30, cacheWrite: 10, hint: "Retrieved documents change per query; only instructions are cached." },
  // The same files and tool definitions are resent on every step
  { label: "Coding agent", input: 20_000, output: 1_500, cacheHit: 85, cacheWrite: 5, hint: "Agents resend the same files and tools each step: very high cache reuse." },
  // Each document is new, so there is nothing to reuse
  { label: "Summarize", input: 8_000, output: 300, cacheHit: 0, cacheWrite: 0, hint: "Every document is new, so there is little to cache." },
];

const FIELDS: Array<{
  key: keyof RequestUsage;
  en: string;
  min: number;
}> = [
  { key: "requestsPerDay", en: "Requests per day", min: 0 },
  { key: "inputTokensPerRequest", en: "Input tokens / request", min: 0 },
  { key: "outputTokensPerRequest", en: "Output tokens / request", min: 0 },
  { key: "days", en: "Days in period", min: 1 },
];

function formatUsd(value: number): string {
  if (value >= 100) return `$${value.toFixed(0)}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toFixed(4)}`;
}

export const RequestUsageFields: React.FC<RequestUsageFieldsProps> = ({
  inputs,
  estimatedTotal,
  longContextApplied,
  onChange,
}) => {
  const usage = inputs.requestUsage;
  const [showCounter, setShowCounter] = useState(false);
  const closeCounter = useCallback(() => setShowCounter(false), []);

  const update = (patch: Partial<RequestUsage>) => {
    const nextUsage = { ...usage, ...patch };
    const derived = deriveTotalsFromRequests(nextUsage);
    onChange({
      ...inputs,
      requestUsage: nextUsage,
      ...(derived ?? { totalTokens: 0 }),
    });
  };

  const perDay = estimatedTotal !== null && usage.days > 0 ? estimatedTotal / usage.days : null;

  return (
    <div className="md:col-span-2 space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-slate-400 uppercase tracking-wider font-medium mr-1">
          {"Use case:"}
        </span>
        {USE_CASE_PRESETS.map((preset) => {
          const isActive =
            usage.inputTokensPerRequest === preset.input &&
            usage.outputTokensPerRequest === preset.output &&
            inputs.cacheHitRate === preset.cacheHit &&
            inputs.cacheWriteRate === preset.cacheWrite;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={isActive}
              title={`${preset.hint} Sets ${preset.cacheHit}% cache hits, ${preset.cacheWrite}% cache writes.`}
              onClick={() => {
                const nextUsage = {
                  ...usage,
                  inputTokensPerRequest: preset.input,
                  outputTokensPerRequest: preset.output,
                };
                onChange({
                  ...inputs,
                  requestUsage: nextUsage,
                  cacheHitRate: preset.cacheHit,
                  cacheWriteRate: preset.cacheWrite,
                  ...(deriveTotalsFromRequests(nextUsage) ?? { totalTokens: 0 }),
                });
              }}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((field) => (
          <label key={field.key} className="space-y-1 block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {field.en}
            </span>
            <NumberInput
              inputMode="numeric"
              integer
              min={field.min}
              step={field.key === "days" ? 1 : tokenStep}
              value={usage[field.key]}
              onValueChange={(n) => update({ [field.key]: n })}
              className="glass-input w-full pl-3 py-2 text-xs rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 min-h-[38px]"
            />
          </label>
        ))}
      </div>

      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setShowCounter(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
      >
        <TextCursorInput className="w-3.5 h-3.5" />
        {"Not sure? Count tokens from text"}
      </button>

      <TokenCounter
        isOpen={showCounter}
        onClose={closeCounter}
        onUseAsInput={(tokens) => update({ inputTokensPerRequest: tokens })}
        onUseAsOutput={(tokens) => update({ outputTokensPerRequest: tokens })}
      />

      <p
        aria-live="polite"
        className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-800/60 rounded-lg px-3 py-2"
      >
        {"Total: "}
        <span className="font-semibold text-slate-900 dark:text-white">
          {formatTokenCount(inputs.totalTokens)}
        </span>{" "}
        {`tokens over ${usage.days} days`} ·{" "}
        {Math.round(inputs.inputRatio * 10) / 10}% input
        {perDay !== null && (
          <>
            {" "}·{" "}
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              ≈ {formatUsd(perDay)}
              {"/day"}
            </span>
          </>
        )}
      </p>

      {longContextApplied ? (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
          {"Prompts this large are billed at the selected model's long-context rate, which is included above."}
        </p>
      ) : usage.inputTokensPerRequest >= 100_000 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {"Some models charge more for prompts over 100K–272K tokens; compared models apply their long-context rates automatically."}
        </p>
      ) : null}
    </div>
  );
};
