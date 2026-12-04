import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TokenSlider } from "@/components/TokenSlider";

const renderSlider = (value: number, onChange: (n: number) => void) =>
  render(
    <TokenSlider id="s" value={value} onChange={onChange} min={1_000_000} max={2_000_000_000} hardMax={1e12} />
  );

describe("TokenSlider", () => {
  it("keeps the step arrows inactive below the end", () => {
    renderSlider(100_000_000, () => {});
    expect(screen.getByRole("button", { name: "Increase tokens" })).toBeDisabled();
  });

  it("steps past the slider range from the end capsule", () => {
    let latest = 2_000_000_000;
    renderSlider(latest, (n) => (latest = n));
    const up = screen.getByRole("button", { name: "Increase tokens" });
    fireEvent.pointerDown(up);
    fireEvent.pointerUp(up);
    expect(latest).toBe(2_010_000_000);
  });

  it("steps back below the end with the down arrow", () => {
    let latest = 2_000_000_000;
    renderSlider(latest, (n) => (latest = n));
    const down = screen.getByRole("button", { name: "Decrease tokens" });
    fireEvent.pointerDown(down);
    fireEvent.pointerUp(down);
    expect(latest).toBe(1_990_000_000);
  });
});
