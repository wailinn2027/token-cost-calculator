"use client";

import React, { useSyncExternalStore } from "react";
import { Moon, Sun, RefreshCw, ShieldCheck, AlertTriangle } from "lucide-react";
import { PricingCatalogue } from "@/types/pricing";
import { Logo } from "./Logo";

// The inline script in layout.tsx sets the "dark" class before hydration,
// so the <html> class is the source of truth for the current theme.
function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

interface HeaderProps {
  catalogue: PricingCatalogue | null;
  isLoading: boolean;
  onRefresh: () => void;
  onOpenSources: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  catalogue,
  isLoading,
  onRefresh,
  onOpenSources,
}) => {
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false
  );

  const toggleTheme = () => {
    const nextDark = !isDark;
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("theme", nextDark ? "dark" : "light");
    } catch {
      // theme preference is best-effort
    }
  };

  const formattedTime = catalogue?.lastRefreshed
    ? new Date(catalogue.lastRefreshed).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  return (
    <header className="sticky top-0 z-30 w-full glass-panel border-b border-slate-200/50 dark:border-slate-800/50 px-4 lg:px-8 py-3.5 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <Logo className="w-9 h-9 shrink-0" />
          <div>
            <span className="block font-semibold text-lg tracking-tight text-slate-900 dark:text-white">
              Token Cost Calculator
            </span>
            <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
              Real-time verified AI token pricing & cost modeling
            </p>
          </div>
        </div>

        {/* Pricing Freshness & Actions */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* Pricing status: one control that shows data freshness and opens the Sources dialog */}
          {(() => {
            const status = catalogue?.isFallback
              ? {
                  label: "Fallback",
                  description: "Live feed unavailable; showing verified snapshot prices",
                  style: "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-800/50 hover:bg-amber-100 dark:hover:bg-amber-950/50",
                }
              : catalogue?.sourceMode === "A"
                ? {
                    label: "Live",
                    description: "Verified snapshot prices plus OpenRouter live catalogue",
                    style: "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-800/50 hover:bg-blue-100 dark:hover:bg-blue-950/50",
                  }
                : {
                    label: "Snapshot",
                    description: "Verified official snapshot prices",
                    style: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800/50 hover:bg-emerald-100 dark:hover:bg-emerald-950/50",
                  };

            return (
              <button
                onClick={onOpenSources}
                aria-label={`Pricing sources: ${status.label}. ${status.description}. Updated ${formattedTime}.`}
                title={`${status.description} · Click to view sources`}
                className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${status.style}`}
              >
                {catalogue?.isFallback ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5" />
                )}
                <span>{status.label}</span>
                <span suppressHydrationWarning className="hidden sm:inline opacity-70 text-[10px]">
                  · {formattedTime}
                </span>
              </button>
            );
          })()}

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh pricing data"
            className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition disabled:opacity-50"
            title="Reload the cached price catalogue"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle dark/light theme"
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition border border-transparent hover:border-slate-300 dark:hover:border-slate-700"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>
      </div>
    </header>
  );
};
