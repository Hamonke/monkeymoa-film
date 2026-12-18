import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnalyticsEvents, useAnalytics } from "./useAnalytics";

describe("local-only analytics", () => {
  it("never reports analytics as enabled and sends nothing", () => {
    const { result } = renderHook(() => useAnalytics());
    expect(result.current.isEnabled).toBe(false);
    expect(result.current.track(AnalyticsEvents.PROJECT_EXPORTED, { format: "mp4" })).toBeUndefined();
    expect(result.current.identify("someone", { plan: "free" })).toBeUndefined();
  });

  it("has no PostHog client initialisation or analytics key path left", () => {
    const source = readFileSync(resolve(__dirname, "useAnalytics.ts"), "utf8");
    expect(source).not.toMatch(/posthog/i);
    expect(source).not.toContain("VITE_PUBLIC_POSTHOG");
    expect(source).not.toMatch(/import\s*\(/);
    expect(source).not.toContain("api_host");
  });
});
