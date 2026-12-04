"use client";

import React from "react";
import { CostBreakdown } from "@/lib/calculator";
import { formatCurrency, formatNumber } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface CostBreakdownChartProps {
  breakdown: CostBreakdown | null;
  modelName: string;
}

export const CostBreakdownChart: React.FC<CostBreakdownChartProps> = ({
  breakdown,
  modelName,
}) => {
  if (!breakdown || breakdown.hasUnknownPricing || breakdown.estimatedTotal === null) {
    return (
      <div className="glass-panel p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 text-center py-8">
        <p className="text-xs text-slate-400">
          Cost breakdown chart is unavailable for models with missing or unverified pricing.
        </p>
      </div>
    );
  }

  const data = [
    {
      name: "Normal Input",
      cost: breakdown.normalInputCost ?? 0,
      tokens: breakdown.normalInputTokens,
      color: "#6366f1", // Indigo
    },
    {
      name: "Cached Input",
      cost: breakdown.cachedInputCost ?? 0,
      tokens: breakdown.cachedInputTokens,
      color: "#06b6d4", // Cyan
    },
    {
      name: "Cache Write",
      cost: breakdown.cacheWriteCost ?? 0,
      tokens: breakdown.cacheWriteTokens,
      color: "#8b5cf6", // Purple
    },
    {
      name: "Output",
      cost: breakdown.outputCost ?? 0,
      tokens: breakdown.adjustedOutputTokens,
      color: "#ec4899", // Pink
    },
  ];

  if (breakdown.additionalCharges > 0) {
    data.push({
      name: "Additional Charges",
      cost: breakdown.additionalCharges,
      tokens: 0,
      color: "#f59e0b", // Amber
    });
  }

  return (
    <div className="glass-panel p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800/60 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200/50 dark:border-slate-800/50 gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Cost Distribution for {modelName}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total Estimated: <span className="font-semibold text-indigo-600 dark:text-indigo-400">{formatCurrency(breakdown.estimatedTotal)}</span>
          </p>
        </div>
        {breakdown.batchDiscountApplied > 0 && (
          <span className="text-xs px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-medium">
            Saved {formatCurrency(breakdown.batchDiscountApplied)} with Batch API
          </span>
        )}
      </div>

      <div className="h-48 w-full mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
          >
            <XAxis
              type="number"
              tickFormatter={(val) => `$${val}`}
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 11, fill: "#94a3b8" }}
              axisLine={false}
              tickLine={false}
              width={110}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0].payload;
                  return (
                    <div className="glass-panel p-2.5 rounded-lg text-xs shadow-lg border border-slate-200 dark:border-slate-700">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.name}
                      </div>
                      <div className="text-indigo-600 dark:text-indigo-400 font-bold mt-1">
                        {formatCurrency(item.cost)}
                      </div>
                      {item.tokens > 0 && (
                        <div className="text-slate-400 text-[10px]">
                          Tokens: {formatNumber(item.tokens)}
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="cost" radius={[0, 4, 4, 0]}>
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Numerical breakdown badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-200/40 dark:border-slate-800/40">
        {data.map((item) => (
          <div key={item.name} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-1.5 mb-0.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.name}</span>
            </div>
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {formatCurrency(item.cost)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
