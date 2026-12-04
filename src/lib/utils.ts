import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(num: number): string {
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(2) + "B";
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1) + "M";
  }
  if (num >= 1_000) {
    return (num / 1_000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + "k";
  }
  return num.toLocaleString();
}

export function formatTokenCount(num: number): string {
  if (!Number.isFinite(num) || num < 0) return "0";
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(2) + "B";
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1) + "M";
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1) + "k";
  }
  return String(Math.round(num));
}

export function formatCurrency(num: number | null | undefined, maximumFractionDigits = 4): string {
  if (num === null || num === undefined) {
    return "Unavailable";
  }
  if (num === 0) {
    return "$0.00";
  }
  if (num < 0.01 && num > 0) {
    return "$" + num.toFixed(maximumFractionDigits);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    // Whole-dollar amounts read best as cents; keep extra precision below $1.
    maximumFractionDigits: num >= 1 ? 2 : Math.max(2, maximumFractionDigits),
  }).format(num);
}
