"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, TextCursorInput } from "lucide-react";
import { estimateTokens } from "@/lib/tokenEstimate";

interface TokenCounterProps {
  isOpen: boolean;
  onClose: () => void;
  onUseAsInput: (tokens: number) => void;
  onUseAsOutput: (tokens: number) => void;
}

/** Dialog: paste a prompt or a sample answer to get a rough token count. */
export const TokenCounter: React.FC<TokenCounterProps> = ({
  isOpen,
  onClose,
  onUseAsInput,
  onUseAsOutput,
}) => {
  const [text, setText] = useState("");
  const estimate = useMemo(() => estimateTokens(text), [text]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    textareaRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="token-counter-title"
        onClick={(e) => e.stopPropagation()}
        className="glass-panel w-full max-w-xl rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-5 shadow-2xl space-y-3 bg-white dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <h3
            id="token-counter-title"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"
          >
            <TextCursorInput className="w-4 h-4 text-indigo-500" />
            {"Count tokens from text"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={"Close token counter"}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <label
          htmlFor="token-counter-text"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {"Paste a prompt or a sample answer"}
        </label>
        <textarea
          id="token-counter-text"
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={
            "System prompt, user message, retrieved documents…"
          }
          className="glass-input w-full px-3 py-2 text-xs rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-y"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            aria-live="polite"
            className="text-xs text-slate-600 dark:text-slate-400"
          >
            ≈{" "}
            <span className="font-semibold text-slate-900 dark:text-white">
              {text ? estimate.tokens.toLocaleString() : 0}
            </span>{" "}
            tokens · {estimate.words.toLocaleString()} {"words"}{" "}
            · {estimate.characters.toLocaleString()}{" "}
            {"characters"}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={!text}
              onClick={() => {
                onUseAsInput(estimate.tokens);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition disabled:opacity-40"
            >
              {"Use as input / request"}
            </button>
            <button
              type="button"
              disabled={!text}
              onClick={() => {
                onUseAsOutput(estimate.tokens);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition disabled:opacity-40"
            >
              {"Use as output / request"}
            </button>
          </div>
        </div>
        <p className="text-[10px] text-slate-400">
          {"Estimate only: each provider's tokenizer differs, usually within about 20%. Non-Latin scripts such as Myanmar use more tokens per character."}
        </p>
      </div>
    </div>
  );
};
