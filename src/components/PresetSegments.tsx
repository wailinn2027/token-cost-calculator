"use client";

import React from "react";

interface PresetSegmentsProps {
  value: number;
  presets: Array<{ label: string; value: number }>;
  onSelect: (value: number) => void;
}

/** Segmented preset picker with a highlight that glides to the active option. */
export const PresetSegments: React.FC<PresetSegmentsProps> = ({ value, presets, onSelect }) => {
  const activeIndex = presets.findIndex((p) => p.value === value);
  const count = presets.length;

  return (
    <div
      role="group"
      aria-label="Token presets"
      className="relative inline-grid p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/70 ring-1 ring-inset ring-slate-200/70 dark:ring-slate-700/50"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 bottom-0.5 rounded-md bg-linear-to-b from-indigo-500 to-indigo-600 shadow-md shadow-indigo-500/30 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          activeIndex === -1 ? "opacity-0 scale-90" : "opacity-100 scale-100"
        }`}
        style={{
          width: `calc((100% - 4px) / ${count})`,
          left: `calc(2px + (100% - 4px) / ${count} * ${Math.max(0, activeIndex)})`,
        }}
      />
      {presets.map((preset, i) => (
        <button
          key={preset.label}
          type="button"
          aria-pressed={i === activeIndex}
          onClick={() => onSelect(preset.value)}
          className={`relative z-10 px-[5px] py-0.5 min-h-[24px] rounded-md text-[11px] font-semibold tabular-nums transition-colors duration-300 ${
            i === activeIndex
              ? "text-white"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
};
