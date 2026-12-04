import { describe, it, expect, vi, afterEach } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("Pricing catalogue cache", () => {
  it("caches the fallback so an upstream outage is not retried on every request", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("upstream down"));
    vi.stubGlobal("fetch", fetchMock);
    const { getPricingCatalogue } = await import("../lib/pricing/service");

    const first = await getPricingCatalogue();
    const second = await getPricingCatalogue();

    expect(first.isFallback).toBe(true);
    expect(first.sourceMode).toBe("P");
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
