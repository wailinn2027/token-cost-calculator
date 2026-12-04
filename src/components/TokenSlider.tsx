"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { formatTokenCount } from "@/lib/utils";
import { tokenStep, useHoldStep } from "./NumberInput";
import { TrackShimmer } from "./RangeSlider";

interface TokenSliderProps {
  id: string;
  value: number;
  onChange: (next: number) => void;
  /** Slider range. Values above max stay reachable with the step arrows. */
  min: number;
  max: number;
  /** Highest value the arrows allow. */
  hardMax: number;
  describedBy?: string;
}

// Soft ease-out used by every moving part, so they settle together
const EASE = "duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * Token slider. At the right end the thumb grows into a capsule with up and
 * down arrows, so totals beyond the slider's range can still be stepped.
 */
export const TokenSlider: React.FC<TokenSliderProps> = ({
  id,
  value,
  onChange,
  min,
  max,
  hardMax,
  describedBy,
}) => {
  const [dragging, setDragging] = useState(false);
  const { holdHandlers } = useHoldStep(value, onChange, tokenStep, min, hardMax);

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

  const pct = Math.min(1, Math.max(0, (value - min) / (max - min))) * 100;
  const atEnd = value >= max;
  // While dragging, follow the pointer exactly; otherwise glide to new values
  const glide = dragging ? "" : `transition-all ${EASE}`;

  return (
    <div className="group relative h-11 select-none">
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1_000_000}
        value={Math.min(value, max)}
        aria-describedby={describedBy}
        aria-valuetext={`${formatTokenCount(value)} tokens`}
        onPointerDown={() => setDragging(true)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="token-range absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer"
      />

      {/* Track, inset by half the thumb so the thumb centre matches the input */}
      <div className="pointer-events-none absolute z-20 inset-x-[9px] top-1/2 -translate-y-1/2 h-1.5">
        <div className="absolute -inset-x-[9px] inset-y-0 rounded-full bg-slate-200 dark:bg-slate-700/70" />
        <div
          className={`absolute -left-[9px] inset-y-0 rounded-full overflow-hidden bg-linear-to-r from-indigo-500 to-violet-500 ${glide}`}
          style={{ width: `calc(${pct}% + 9px)` }}
        >
          <TrackShimmer />
        </div>

        {/* Thumb, which becomes the step capsule at the end */}
        <div
          className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col overflow-hidden rounded-full ${glide} ${
            atEnd
              ? "z-20 pointer-events-auto w-7 h-11 bg-linear-to-b from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/40 ring-1 ring-white/20"
              : "pointer-events-none w-[18px] h-[18px] bg-white ring-2 ring-indigo-500 shadow-md shadow-indigo-500/20 group-hover:scale-110 group-active:scale-110 group-has-[input:focus-visible]:ring-4 group-has-[input:focus-visible]:ring-indigo-500/40"
          }`}
          style={{ left: atEnd ? "calc(100% - 5px)" : `${pct}%` }}
        >
          {(
            [
              [1, "Increase tokens", ChevronUp],
              [-1, "Decrease tokens", ChevronDown],
            ] as const
          ).map(([direction, label, Icon], i) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              tabIndex={atEnd ? 0 : -1}
              disabled={!atEnd || (direction === 1 && value >= hardMax)}
              {...holdHandlers(direction)}
              className={`flex-1 flex items-center justify-center text-white/90 hover:text-white hover:bg-white/15 active:bg-white/25 focus-visible:outline-none focus-visible:bg-white/20 disabled:pointer-events-none transition-all ${EASE} ${
                atEnd ? "opacity-100 translate-y-0 delay-150" : `opacity-0 ${i === 0 ? "translate-y-1" : "-translate-y-1"}`
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
