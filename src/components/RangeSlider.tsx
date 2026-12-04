"use client";

import React, { useEffect, useState } from "react";

interface RangeSliderProps {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  describedBy?: string;
  valueText?: string;
}

const EASE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/** Soft light that sweeps along a slider's filled track. */
export const TrackShimmer: React.FC = () => (
  <span
    aria-hidden="true"
    className="absolute inset-0 bg-linear-to-r from-transparent via-white/40 to-transparent animate-[track-shimmer_2.8s_ease-in-out_infinite] motion-reduce:hidden"
  />
);

/** Themed slider matching TokenSlider's track and thumb. */
export const RangeSlider: React.FC<RangeSliderProps> = ({
  id,
  value,
  min,
  max,
  step = 1,
  onChange,
  describedBy,
  valueText,
}) => {
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging]);

  const span = max - min;
  const pct = span > 0 ? Math.min(1, Math.max(0, (value - min) / span)) * 100 : 0;
  // Follow the pointer exactly while dragging; glide to values set elsewhere
  const glide = dragging ? "" : `transition-all ${EASE}`;

  return (
    <div className="group relative h-7 select-none">
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-describedby={describedBy}
        aria-valuetext={valueText}
        onPointerDown={() => setDragging(true)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="token-range absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        disabled={span <= 0}
      />
      <div className="pointer-events-none absolute z-20 inset-x-[9px] top-1/2 -translate-y-1/2 h-1.5">
        <div className="absolute -inset-x-[9px] inset-y-0 rounded-full bg-slate-200 dark:bg-slate-700/70" />
        <div
          className={`absolute -left-[9px] inset-y-0 rounded-full overflow-hidden bg-linear-to-r from-indigo-500 to-violet-500 ${glide}`}
          style={{ width: `calc(${pct}% + 9px)` }}
        >
          <TrackShimmer />
        </div>
        <div
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[18px] h-[18px] rounded-full bg-white ring-2 ring-indigo-500 shadow-md shadow-indigo-500/20 group-hover:scale-110 group-active:scale-110 group-has-[input:focus-visible]:ring-4 group-has-[input:focus-visible]:ring-indigo-500/40 ${glide}`}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
};
