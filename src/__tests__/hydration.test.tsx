import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import Home from "../app/page";
import { DEFAULT_CALCULATOR_INPUTS } from "../lib/calculator";

describe("Hydration & State Persistence Regression Tests", () => {
  beforeEach(() => {
    localStorage.clear();
    // Mock global fetch to return fallback response to avoid real network calls
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: async () => ({}),
      } as Response)
    );
  });

  it("regression: first paint shows default inputs and loads saved inputs from localStorage post-mount", async () => {
    // Simulate saved inputs in localStorage (1.09B tokens = 1,090,000,000)
    const savedInputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      totalTokens: 1_090_000_000,
    };
    localStorage.setItem("tokenlens_inputs", JSON.stringify(savedInputs));

    render(<Home />);

    // Post-mount useEffect asynchronously loads saved 1.09B tokens
    await waitFor(() => {
      expect(screen.getAllByText("1.09B").length).toBeGreaterThan(0);
    });

    // Verify localStorage was preserved and not overwritten with defaults
    const persisted = JSON.parse(localStorage.getItem("tokenlens_inputs") || "{}");
    expect(persisted.totalTokens).toBe(1_090_000_000);
  });

  it("uses DEFAULT_CALCULATOR_INPUTS when localStorage is empty", async () => {
    render(<Home />);

    // Should display 100.0M tokens
    await waitFor(() => {
      expect(screen.getAllByText("100.0M").length).toBeGreaterThan(0);
    });
  });

  it("opens a shared link with its inputs instead of saved ones", async () => {
    localStorage.setItem(
      "tokenlens_inputs",
      JSON.stringify({ ...DEFAULT_CALCULATOR_INPUTS, totalTokens: 1_090_000_000 })
    );
    window.history.replaceState(null, "", "/?t=420000000&ir=70&m=Anthropic:claude-sonnet-5-5");

    render(<Home />);

    await waitFor(() => {
      expect(screen.getAllByText("420.0M").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/Claude Sonnet/i).length).toBeGreaterThan(0);
    // Opening a link does not overwrite the visitor's own saved inputs
    expect(JSON.parse(localStorage.getItem("tokenlens_inputs") || "{}").totalTokens).toBe(1_090_000_000);
    window.history.replaceState(null, "", "/");
  });

  it("per-request mode derives totals from traffic", async () => {
    render(<Home />);
    fireEvent.click(await screen.findByRole("radio", { name: "Per request" }));
    // Defaults: 1,000 req/day x (2,000 + 500) tokens x 30 days = 75M
    await waitFor(() => {
      expect(screen.getAllByText("75.0M").length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText("Requests per day"), { target: { value: "2000" } });
    await waitFor(() => {
      expect(screen.getAllByText("150.0M").length).toBeGreaterThan(0);
    });
    const saved = JSON.parse(localStorage.getItem("tokenlens_inputs") || "{}");
    expect(saved.usageMode).toBe("requests");
    expect(saved.totalTokens).toBe(150_000_000);
  });
});
