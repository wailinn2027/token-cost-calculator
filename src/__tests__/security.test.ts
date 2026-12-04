import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import nextConfig from "../../next.config";

describe("Security Hardening & Configuration", () => {
  it("exports required security headers for /(.*) in next.config.ts", async () => {
    expect(nextConfig.headers).toBeDefined();
    if (typeof nextConfig.headers !== "function") {
      throw new Error("headers must be an async function");
    }

    const headerConfigs = await nextConfig.headers();
    expect(headerConfigs.length).toBeGreaterThan(0);

    const matchAllRule = headerConfigs.find((r) => r.source === "/(.*)");
    expect(matchAllRule).toBeDefined();

    const headersMap = new Map(
      matchAllRule?.headers.map((h) => [h.key.toLowerCase(), h.value])
    );

    expect(headersMap.get("x-content-type-options")).toBe("nosniff");
    expect(headersMap.get("x-frame-options")).toBe("DENY");
    expect(headersMap.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headersMap.get("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
    expect(headersMap.get("strict-transport-security")).toContain("max-age=31536000");
  });

  it("does not expose a public force-refresh endpoint", () => {
    // Prices refresh through server-side caching/revalidation only, so
    // anonymous visitors cannot trigger upstream fetches.
    expect(existsSync("src/app/api/pricing/refresh/route.ts")).toBe(false);
  });
});
