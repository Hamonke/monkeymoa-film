import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { usePhoneEditor } from "./usePhoneEditor";

let matches = true;
let queries: string[] = [];
const listeners = new Set<() => void>();

beforeEach(() => {
  matches = true;
  queries = [];
  listeners.clear();
  vi.stubGlobal("matchMedia", vi.fn((query: string) => {
    queries.push(query);
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  }));
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usePhoneEditor", () => {
  it("selects the phone UI for a narrow touch phone", () => {
    const { result } = renderHook(() => usePhoneEditor());
    expect(result.current).toBe(true);
    expect(queries.some(query => query.includes("max-width: 600px"))).toBe(true);
    expect(queries.some(query => query.includes("hover: none") && query.includes("pointer: coarse"))).toBe(true);
  });

  it("also selects the phone UI for a short landscape phone viewport", () => {
    const { result } = renderHook(() => usePhoneEditor());
    expect(result.current).toBe(true);
    expect(queries.some(query => query.includes("max-height: 500px"))).toBe(true);
  });

  it("does not use the phone UI on a desktop browser without a matching viewport", () => {
    matches = false;
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36",
    });
    const { result } = renderHook(() => usePhoneEditor());
    expect(result.current).toBe(false);
  });
});
