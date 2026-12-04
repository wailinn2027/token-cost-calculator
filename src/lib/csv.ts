import { ModelPricing } from "@/types/pricing";
import { CostBreakdown } from "./calculator";

/**
 * Escapes one CSV cell. Cells that start with a formula character are
 * prefixed with an apostrophe so spreadsheet apps do not run them
 * (model names from the live feed are third-party text).
 */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function buildModelCostCsv(
  rows: Array<{ model: ModelPricing; costResult: CostBreakdown }>
): string {
  const header = [
    "Provider",
    "Model",
    "Model ID",
    "Source",
    "Input $/1M",
    "Cached input $/1M",
    "Cache write $/1M",
    "Output $/1M",
    "Estimated total (USD)",
    "Long-context rate applied",
    "Price date",
  ];
  const body = rows.map(({ model, costResult }) => [
    model.provider,
    model.modelName,
    model.modelId,
    model.sourceType === "official" ? "Official snapshot" : "OpenRouter live feed",
    model.inputPricePerMillion,
    model.cachedInputPricePerMillion,
    model.cacheWritePricePerMillion,
    model.outputPricePerMillion,
    costResult.estimatedTotal === null ? "" : Number(costResult.estimatedTotal.toFixed(6)),
    costResult.longContextApplied ? "yes" : "no",
    (model.verifiedAt ?? model.fetchedAt).slice(0, 10),
  ]);
  return toCsv([header, ...body]);
}

/** Starts a browser download of a CSV file. */
export function downloadCsv(filename: string, csv: string): void {
  // BOM so Excel opens UTF-8 text correctly
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
