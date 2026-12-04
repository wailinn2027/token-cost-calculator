"use client";

import React, { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

type StepFn = (value: number, direction: 1 | -1) => number;

interface NumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "step" | "min" | "max" | "type"> {
  value: number;
  onValueChange: (next: number) => void;
  min?: number;
  max?: number;
  /** A fixed step, or a function giving the step size for the current value. */
  step?: number | StepFn;
  /** Keep whole numbers only. */
  integer?: boolean;
  /** Short text shown inside the field, before the step buttons. */
  suffix?: React.ReactNode;
}

/**
 * Step size that matches the last digit shown by formatTokenCount:
 * 20.0M steps by 0.1M, 2.0k by 0.1k, 1.25B by 0.01B.
 */
export const tokenStep: StepFn = (value, direction) => {
  // Going down from a boundary (1.0M) uses the finer step of the range below
  const v = direction === -1 ? value - 1 : value;
  if (v >= 1_000_000_000) return 10_000_000;
  if (v >= 1_000_000) return 100_000;
  if (v >= 1_000) return 100;
  return 1;
};

export function nextValue(value: number, direction: 1 | -1, step: number | StepFn, min: number, max: number) {
  const size = typeof step === "function" ? step(value, direction) : step;
  // Snap to the step grid, so 20.04M goes up to 20.1M rather than 20.14M
  const snapped =
    direction === 1
      ? Math.floor(value / size + 1e-9) * size + size
      : Math.ceil(value / size - 1e-9) * size - size;
  const rounded = Math.round(snapped * 1e6) / 1e6;
  return Math.min(max, Math.max(min, rounded));
}

/**
 * Step a value once, or repeatedly while a button is held (speeding up).
 * Returns handlers to spread on the step buttons.
 */
export function useHoldStep(
  value: number,
  onValueChange: (next: number) => void,
  step: number | StepFn,
  min: number,
  max: number
) {
  // Latest value and handler for press-and-hold, which outlives a render
  const latest = useRef({ value, onValueChange });
  useEffect(() => {
    latest.current = { value, onValueChange };
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stepOnce = (direction: 1 | -1) => {
    const { value: v, onValueChange: set } = latest.current;
    const next = nextValue(v, direction, step, min, max);
    latest.current.value = next;
    set(next);
  };

  const stopRepeat = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stopRepeat, []);

  const startRepeat = (direction: 1 | -1) => {
    stepOnce(direction);
    const repeat = (delay: number) => {
      timer.current = setTimeout(() => {
        stepOnce(direction);
        repeat(Math.max(40, delay * 0.85));
      }, delay);
    };
    repeat(400);
  };

  const holdHandlers = (direction: 1 | -1) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      startRepeat(direction);
    },
    onPointerUp: stopRepeat,
    onPointerLeave: stopRepeat,
    onPointerCancel: stopRepeat,
  });

  return { stepOnce, holdHandlers };
}

/** Number field with themed step buttons in place of the browser's spinner. */
export const NumberInput: React.FC<NumberInputProps> = ({
  value,
  onValueChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  step = 1,
  integer = false,
  suffix,
  className = "",
  disabled,
  ...rest
}) => {
  const { stepOnce, holdHandlers } = useHoldStep(value, onValueChange, step, min, max);

  const buttonClass =
    "flex-1 flex items-center justify-center px-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:text-indigo-300 dark:hover:bg-indigo-950/50 active:bg-indigo-100 dark:active:bg-indigo-900/50 transition disabled:opacity-40 disabled:pointer-events-none";

  return (
    <div className="relative flex w-full">
      <input
        {...rest}
        type="number"
        value={value}
        min={min}
        max={max === Number.MAX_SAFE_INTEGER ? undefined : max}
        disabled={disabled}
        onChange={(e) => {
          const n = Number(e.target.value);
          const clean = Number.isFinite(n) ? (integer ? Math.floor(n) : n) : min;
          onValueChange(Math.min(max, Math.max(min, clean)));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            stepOnce(e.key === "ArrowUp" ? 1 : -1);
          }
          rest.onKeyDown?.(e);
        }}
        className={`no-spinner ${suffix ? "pr-20" : "pr-8"} ${className}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-8 flex items-center text-[11px] font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">
          {suffix}
        </span>
      )}
      <div className="absolute inset-y-px right-px flex flex-col w-6 overflow-hidden rounded-r-[7px] border-l border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Increase"
          disabled={disabled || value >= max}
          {...holdHandlers(1)}
          className={buttonClass}
        >
          <ChevronUp className="w-3 h-3" />
        </button>
        <span className="h-px bg-slate-200 dark:bg-slate-700/80" />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Decrease"
          disabled={disabled || value <= min}
          {...holdHandlers(-1)}
          className={buttonClass}
        >
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
