"use client";

import React, { useEffect } from "react";
import { ProviderSourceStatus } from "@/types/pricing";
import { X, ExternalLink, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";

interface SourcesModalProps {
  isOpen: boolean;
  onClose: () => void;
  sources: ProviderSourceStatus[];
  onRefresh: () => void;
  isRefreshing: boolean;
  sourceMode?: "A" | "P";
}

export const SourcesModal: React.FC<SourcesModalProps> = ({
  isOpen,
  onClose,
  sources,
  onRefresh,
  isRefreshing,
  sourceMode = "P",
}) => {
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Focus close button on mount
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLiveFeed = sourceMode === "A";

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sources-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-3xl rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-6 shadow-2xl relative max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/50 dark:border-slate-800/50">
          <div>
            <h3 id="sources-modal-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-indigo-500" />
              <span>Pricing Sources & Verification Traceability</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Token Cost Calculator retrieves pricing exclusively from documented provider endpoints and verified official sources.
            </p>
          </div>
          <button
            ref={closeButtonRef}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source Mode Indicator Banner */}
        <div className="mt-3 p-3 rounded-xl border flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center space-x-2.5">
            <span
              className={`px-2 py-0.5 rounded-md font-bold text-xs ${
                isLiveFeed
                  ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800"
                  : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
              }`}
            >
              {isLiveFeed ? "Snapshot + Live Feed" : "Official Snapshot only"}
            </span>
            <span className="text-slate-700 dark:text-slate-300">
              {isLiveFeed
                ? "Official provider rates (hand-verified on the dates below) plus OpenRouter's live model catalogue."
                : "OpenRouter's live catalogue is unavailable right now, so only hand-verified official provider rates are shown."}
            </span>
          </div>
        </div>

        {/* Source Table with responsive scroll */}
        <div className="overflow-x-auto overflow-y-auto py-4 flex-1">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="bg-slate-100/60 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border-b border-slate-200/50 dark:border-slate-800/50">
              <tr>
                <th className="py-2.5 px-3">Provider</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Models</th>
                <th className="py-2.5 px-3">Last Verified</th>
                <th className="py-2.5 px-3 text-right">Source Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40 dark:divide-slate-800/40">
              {sources.map((s) => (
                <tr key={s.provider} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {s.provider}
                  </td>
                  <td className="py-2.5 px-3 capitalize text-slate-500">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        s.sourceType === "official"
                          ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {s.sourceType}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    {s.status === "live" ? (
                      <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-medium text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Live</span>
                      </span>
                    ) : s.status === "snapshot" ? (
                      <span className="flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 font-medium text-[11px]">
                        <ShieldCheck className="w-3 h-3" />
                        <span>Verified snapshot</span>
                      </span>
                    ) : (
                      <span className="flex items-center space-x-1 text-amber-600 dark:text-amber-400 font-medium text-[11px]" title={s.errorDetails}>
                        <AlertCircle className="w-3 h-3 text-amber-500" />
                        <span>Unavailable</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                    {s.modelCount}
                  </td>
                  <td suppressHydrationWarning className="py-2.5 px-3 text-slate-400 text-[11px]">
                    {s.status === "snapshot"
                      ? new Date(s.lastChecked).toLocaleDateString()
                      : new Date(s.lastChecked).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <a
                      href={s.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center space-x-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <span>Official Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer info & refresh action */}
        <div className="pt-4 border-t border-slate-200/50 dark:border-slate-800/50 flex items-center justify-between">
          <p className="text-[11px] text-slate-400 max-w-md">
            Aggregator prices (e.g. OpenRouter) are never conflated with direct provider rates.
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Reload</span>
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
