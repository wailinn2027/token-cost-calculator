import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { estimateTokens } from "../lib/tokenEstimate";
import { RequestUsageFields } from "../components/RequestUsageFields";
import { DEFAULT_CALCULATOR_INPUTS, CalculatorInputs, sanitizeInputs } from "../lib/calculator";

describe("estimateTokens", () => {
  it("returns zero for empty text", () => {
    expect(estimateTokens("")).toEqual({ tokens: 0, characters: 0, words: 0 });
  });

  it("lands near 4 characters per token for English prose", () => {
    const text =
      "You are a helpful assistant. Summarize the following customer support conversation in three bullet points, focusing on the customer's main problem, what the agent tried, and whether the issue was resolved.";
    const { tokens, words } = estimateTokens(text);
    expect(words).toBe(31);
    // Real tokenizers give ~40-45 for this text
    expect(tokens).toBeGreaterThan(text.length / 6);
    expect(tokens).toBeLessThan(text.length / 3);
  });

  it("counts CJK and Myanmar text densely", () => {
    expect(estimateTokens("你好今天天气怎么样").tokens).toBe(9);
    const my = "မင်္ဂလာပါ";
    expect(estimateTokens(my).tokens).toBeGreaterThanOrEqual([...my].length);
  });

  it("splits long numbers into groups", () => {
    expect(estimateTokens("123456789").tokens).toBe(3);
  });
});

describe("RequestUsageFields", () => {
  const base: CalculatorInputs = sanitizeInputs({ ...DEFAULT_CALCULATOR_INPUTS, usageMode: "requests" });

  const renderFields = () => {
    let latest = base;
    render(
      <RequestUsageFields
        inputs={base}
        estimatedTotal={10}
        longContextApplied={false}
        onChange={(next) => {
          latest = next;
        }}
      />
    );
    return () => latest;
  };

  it("use-case presets set tokens and cache rates together", () => {
    const latest = renderFields();
    fireEvent.click(screen.getByRole("button", { name: "Coding agent" }));
    expect(latest().requestUsage.inputTokensPerRequest).toBe(20_000);
    expect(latest().cacheHitRate).toBe(85);
    expect(latest().cacheWriteRate).toBe(5);
    expect(latest().totalTokens).toBe(1_000 * 21_500 * 30);
  });

  it("token counter fills input tokens per request", () => {
    const latest = renderFields();
    fireEvent.click(screen.getByRole("button", { name: /Count tokens from text/ }));
    fireEvent.change(screen.getByLabelText(/Paste a prompt/), { target: { value: "123456789" } });
    fireEvent.click(screen.getByRole("button", { name: "Use as input / request" }));
    expect(latest().requestUsage.inputTokensPerRequest).toBe(3);
  });
});
