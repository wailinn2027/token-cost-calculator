import { describe, expect, it } from "vitest";
import { nextValue, tokenStep } from "@/components/NumberInput";

const up = (v: number) => nextValue(v, 1, tokenStep, 0, 1e12);
const down = (v: number) => nextValue(v, -1, tokenStep, 0, 1e12);

describe("token stepper", () => {
  it("steps by the last shown digit", () => {
    expect(up(20_000_000)).toBe(20_100_000); // 20.0M -> 20.1M
    expect(down(20_000_000)).toBe(19_900_000);
    expect(up(2_000)).toBe(2_100); // 2.0k -> 2.1k
    expect(up(1_500_000_000)).toBe(1_510_000_000); // 1.50B -> 1.51B
    expect(up(7)).toBe(8);
  });

  it("snaps to the step grid", () => {
    expect(up(20_040_000)).toBe(20_100_000);
    expect(down(20_040_000)).toBe(20_000_000);
  });

  it("uses the finer step when crossing down a boundary", () => {
    expect(down(1_000_000)).toBe(999_900); // 1.0M -> 999.9k
    expect(down(1_000_000_000)).toBe(999_900_000);
  });

  it("clamps to min and max", () => {
    expect(nextValue(0, -1, 1, 0, 10)).toBe(0);
    expect(nextValue(10, 1, 1, 0, 10)).toBe(10);
  });
});
