import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ANALYTICS_ENABLED, ONLINE_FEATURES_ENABLED } from "./features";

const webRoot = resolve(__dirname, "../..");
const read = (relativePath: string) => readFileSync(resolve(webRoot, relativePath), "utf8");

describe("MonkeyMoa Film brand", () => {
  it("is the page title, meta and theme colour", () => {
    const html = read("index.html");
    expect(html).toMatch(/<title>MonkeyMoa Film — Local-first video editor<\/title>/);
    expect(html).toContain('name="theme-color" content="#081b12"');
    expect(html).toContain('name="application-name" content="MonkeyMoa Film"');
    expect(html).toMatch(/name="description"[^>]*local-first/i);
    expect(html).not.toMatch(/Open\s*Reel/i);
    expect(html).not.toContain("6366f1");
  });

  it("manifest uses MonkeyMoa Film and points at existing local icons", () => {
    const manifest = JSON.parse(read("public/manifest.json")) as {
      name: string;
      short_name: string;
      description: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; purpose?: string }>;
    };
    expect(manifest.name).toBe("MonkeyMoa Film");
    expect(manifest.short_name).toBe("MonkeyMoa Film");
    expect(manifest.description.toLowerCase()).toContain("local-first");
    expect(manifest.theme_color).toBe("#081b12");
    expect(manifest.background_color).toBe("#081b12");
    const purposes = new Set(manifest.icons.map((icon) => icon.purpose ?? "any"));
    expect(purposes.has("maskable")).toBe(true);
    expect(manifest.icons.some((icon) => icon.sizes === "512x512")).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith("/icons/"), icon.src).toBe(true);
      expect(existsSync(resolve(webRoot, "public", icon.src.slice(1))), icon.src).toBe(true);
    }
    expect(existsSync(resolve(webRoot, "public/icons/apple-touch-icon.png"))).toBe(true);
    expect(existsSync(resolve(webRoot, "public/icons/favicon-32.png"))).toBe(true);
  });

  it("uses the MonkeyMoa mark, not the upstream reel logo", () => {
    expect(read("public/favicon.svg")).toContain('aria-label="MonkeyMoa"');
    expect(read("public/icons/editor-reel.svg")).toContain('aria-label="MonkeyMoa"');
    expect(read("public/icons/monkeymoa-mark.svg")).toContain("MonkeyMoa mark");
  });

  it("keeps the upstream MIT licence notice and adds MonkeyMoa attribution", () => {
    const licence = readFileSync(resolve(webRoot, "../../LICENSE"), "utf8");
    expect(licence).toContain("Copyright (c) 2024-2026 Augustus Otu and Contributors");
    expect(licence).toContain("MIT License");
    const notice = readFileSync(resolve(webRoot, "../../NOTICE"), "utf8");
    expect(notice).toContain("Built on OpenReel Video (MIT) — https://github.com/augani/openreel-video");
    expect(notice.toLowerCase()).toContain("not affiliated with or endorsed");
  });

  it("publishes the deployment flags as local-only and analytics-free", () => {
    expect(ONLINE_FEATURES_ENABLED).toBe(false);
    expect(ANALYTICS_ENABLED).toBe(false);
    expect(read(".env.example")).not.toContain("VITE_PUBLIC_POSTHOG");
  });
});
