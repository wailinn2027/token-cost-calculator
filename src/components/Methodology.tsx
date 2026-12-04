import React from "react";
import { BookOpen } from "lucide-react";
import { OFFICIAL_PROVIDER_SOURCES } from "@/lib/pricing/officialSnapshot";

const STEPS: Array<{ title: string; body: string }> = [
  {
    title: "Split tokens",
    body: "Total tokens are split into input and output by the input ratio. In Per request mode the total is requests per day × (input + output tokens per request) × days.",
  },
  {
    title: "Add overhead",
    body: "Extra usage (0–10%) is added to both sides for retries, system prompts and other tokens that are easy to forget.",
  },
  {
    title: "Apply caching",
    body: "Input tokens are divided into cache reads, cache writes and normal input by the cache rates. Cache reads use the cached price; cache writes use the provider's write price, or the normal input price when the provider does not bill writes separately.",
  },
  {
    title: "Price each part",
    body: "Each part is multiplied by its price per 1M tokens. When a request's prompt is large enough, models with a long-context tier use those higher rates for the whole request (Per request mode only, since a lifetime total does not say how large each prompt is).",
  },
  {
    title: "Discounts and extras",
    body: "The batch discount, if on and supported by the model, is taken off the token cost. Additional charges are then added as a flat amount.",
  },
];

const NOT_INCLUDED = [
  "Taxes, currency conversion and payment fees",
  "Volume discounts, committed-use deals and enterprise pricing",
  "Image, audio, video and tool-call fees (web search, code execution)",
  "Off-peak discounts (DeepSeek lists peak-hour rates here) and regional pricing",
  "Rate limits and free-tier quotas",
];

export const Methodology: React.FC = () => {
  const officialSources = Object.values(OFFICIAL_PROVIDER_SOURCES).filter(
    (s) => s.sourceType === "official"
  );

  return (
    <section
      id="methodology"
      aria-labelledby="methodology-title"
      className="max-w-7xl w-full mx-auto px-4 lg:px-8 pb-6"
    >
      <details className="glass-panel group rounded-2xl border border-slate-200/60 dark:border-slate-800/60 p-5">
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
          <span id="methodology-title" className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <BookOpen className="w-4 h-4 text-indigo-500" />
            How estimates are calculated
          </span>
          <span className="text-xs text-indigo-600 dark:text-indigo-400 group-open:hidden">Show</span>
          <span className="text-xs text-indigo-600 dark:text-indigo-400 hidden group-open:inline">Hide</span>
        </summary>

        <div className="mt-4 grid gap-6 md:grid-cols-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <ol className="space-y-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span className="shrink-0 w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center justify-center">
                  {i + 1}
                </span>
                <span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{step.title}.</span>{" "}
                  {step.body}
                </span>
              </li>
            ))}
          </ol>

          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">Where prices come from</h3>
              <p>
                Official rates are copied by hand from each provider&apos;s pricing page and checked on the dates
                below. Other models come from OpenRouter&apos;s live catalogue and are labelled &ldquo;Live Feed&rdquo;;
                those are OpenRouter&apos;s prices, which can differ from buying direct.
              </p>
              <ul className="mt-2 space-y-1">
                {officialSources.map((s) => (
                  <li key={s.name}>
                    <a
                      href={s.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {s.name}
                    </a>{" "}
                    — checked {s.verifiedAt.slice(0, 10)}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">Not included</h3>
              <ul className="list-disc pl-4 space-y-0.5">
                {NOT_INCLUDED.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-500 border-t border-slate-200/50 dark:border-slate-800/50 pt-3">
              Estimates are for planning only and are not a bill or a quote. Always confirm current prices
              on the provider&apos;s own page before committing to a budget.
            </p>
          </div>
        </div>
      </details>
    </section>
  );
};
