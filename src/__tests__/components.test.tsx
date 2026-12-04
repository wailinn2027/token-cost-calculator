import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CalculatorPanel } from "../components/CalculatorPanel";
import { MultiModelComparison } from "../components/MultiModelComparison";
import { ModelSelectorModal } from "../components/ModelSelectorModal";
import { ModelTable } from "../components/ModelTable";
import { calculateCost, DEFAULT_CALCULATOR_INPUTS } from "../lib/calculator";
import { OFFICIAL_MODELS_SNAPSHOT } from "../lib/pricing/officialSnapshot";

describe("CalculatorPanel Component", () => {
  it("renders with default inputs and displays normalized shares", () => {
    const breakdown = calculateCost(DEFAULT_CALCULATOR_INPUTS, OFFICIAL_MODELS_SNAPSHOT[0]);
    let currentInputs = DEFAULT_CALCULATOR_INPUTS;

    render(
      <CalculatorPanel
        inputs={currentInputs}
        breakdown={breakdown}
        onChange={(newInputs) => {
          currentInputs = newInputs;
        }}
      />
    );

    expect(screen.getByText("Usage & Cache Controls")).toBeInTheDocument();
    expect(screen.getByText("Lifetime Tokens")).toBeInTheDocument();
    expect(screen.getAllByText("100.0M").length).toBeGreaterThan(0);
  });

  it("couples cache hit and cache write sliders so sum cannot exceed 100%", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      cacheHitRate: 80,
      cacheWriteRate: 20,
    };
    const breakdown = calculateCost(inputs, OFFICIAL_MODELS_SNAPSHOT[0]);

    render(
      <CalculatorPanel
        inputs={inputs}
        breakdown={breakdown}
        onChange={() => {}}
      />
    );

    // Normalization notice should NOT exist
    expect(screen.queryByText(/Cache Normalization Notice:/i)).not.toBeInTheDocument();
    // Cache write slider should have max of 20% (100 - 80)
    expect(screen.getByText(/Proportion creating or updating cached prompts \(Max: 20%\)/i)).toBeInTheDocument();
  });

  it("displays Billion (B) formatting when tokens >= 1,000,000,000", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      totalTokens: 1_500_000_000,
    };
    const breakdown = calculateCost(inputs, OFFICIAL_MODELS_SNAPSHOT[0]);

    render(
      <CalculatorPanel
        inputs={inputs}
        breakdown={breakdown}
        onChange={() => {}}
      />
    );

    expect(screen.getAllByText("1.50B").length).toBeGreaterThan(0);
  });

  it("resets to 100M when Reset button is clicked", () => {
    const inputs = {
      ...DEFAULT_CALCULATOR_INPUTS,
      totalTokens: 500_000_000,
    };
    const breakdown = calculateCost(inputs, OFFICIAL_MODELS_SNAPSHOT[0]);
    let updatedInputs = inputs;

    render(
      <CalculatorPanel
        inputs={inputs}
        breakdown={breakdown}
        onChange={(newInputs) => {
          updatedInputs = newInputs;
        }}
      />
    );

    const resetBtn = screen.getByText("Reset to default (100M)");
    fireEvent.click(resetBtn);

    expect(updatedInputs.totalTokens).toBe(100_000_000);
  });
});

describe("MultiModelComparison Component", () => {
  it("renders 4 model comparison cards with change model buttons", () => {
    const models = OFFICIAL_MODELS_SNAPSHOT.slice(0, 4);
    let selectedSlotIndex: number | null = null;

    render(
      <MultiModelComparison
        models={models}
        inputs={DEFAULT_CALCULATOR_INPUTS}
        activeModel={models[0]}
        onSelectActiveModel={() => {}}
        onChangeModelSlot={(slot) => {
          selectedSlotIndex = slot;
        }}
      />
    );

    expect(screen.getByText(/4-Model Side-by-Side Comparison/i)).toBeInTheDocument();
    const changeButtons = screen.getAllByText(/Change Model/i);
    expect(changeButtons).toHaveLength(4);

    // Click change model on slot 1
    fireEvent.click(changeButtons[1]);
    expect(selectedSlotIndex).toBe(1);
  });
});

describe("ModelSelectorModal Component", () => {
  it("renders model list with search and filter tabs", () => {
    render(
      <ModelSelectorModal
        isOpen={true}
        onClose={() => {}}
        allModels={OFFICIAL_MODELS_SNAPSHOT}
        inputs={DEFAULT_CALCULATOR_INPUTS}
        slotIndex={0}
        currentModel={OFFICIAL_MODELS_SNAPSHOT[0]}
        onSelectModel={() => {}}
        sourceMode="P"
      />
    );

    expect(screen.getByText("Select Model for Slot #1")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Search model name/i)).toBeInTheDocument();
    expect(screen.getAllByText("OpenAI").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Anthropic").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Select Model").length).toBeGreaterThan(0);
  });

  it("closes ModelSelectorModal on Escape key press", () => {
    let closed = false;

    render(
      <ModelSelectorModal
        isOpen={true}
        onClose={() => {
          closed = true;
        }}
        allModels={OFFICIAL_MODELS_SNAPSHOT}
        inputs={DEFAULT_CALCULATOR_INPUTS}
        slotIndex={0}
        currentModel={OFFICIAL_MODELS_SNAPSHOT[0]}
        onSelectModel={() => {}}
        sourceMode="P"
      />
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(closed).toBe(true);
  });
});

describe("CalculatorPanel Presets", () => {
  it("updates token count when a preset pill is clicked", () => {
    const breakdown = calculateCost(DEFAULT_CALCULATOR_INPUTS, OFFICIAL_MODELS_SNAPSHOT[0]);
    let currentInputs = DEFAULT_CALCULATOR_INPUTS;

    render(
      <CalculatorPanel
        inputs={currentInputs}
        breakdown={breakdown}
        onChange={(newInputs) => {
          currentInputs = newInputs;
        }}
      />
    );

    const pill500M = screen.getByText("500M");
    fireEvent.click(pill500M);
    expect(currentInputs.totalTokens).toBe(500_000_000);
  });
});

describe("ModelTable pagination", () => {
  const manyModels = Array.from({ length: 45 }, (_, i) => ({
    ...OFFICIAL_MODELS_SNAPSHOT[0],
    modelId: `test-model-${i}`,
    modelName: `Test Model ${i}`,
  }));

  it("renders one page of rows and pages through the rest", () => {
    render(
      <ModelTable
        models={manyModels}
        inputs={DEFAULT_CALCULATOR_INPUTS}
        selectedModel={null}
        onSelectModel={() => {}}
      />
    );

    expect(screen.getByText(/Showing 1–20 of 45 models/)).toBeInTheDocument();
    // Desktop table body: 20 model rows on the first page
    expect(document.querySelectorAll("tbody tr").length).toBe(20);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/Showing 41–45 of 45 models/)).toBeInTheDocument();
    expect(document.querySelectorAll("tbody tr").length).toBe(5);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
