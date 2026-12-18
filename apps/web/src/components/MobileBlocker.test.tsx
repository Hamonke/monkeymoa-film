import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { isMobileBrowser, MobileBlocker } from "./MobileBlocker";

describe("web editor device gate", () => {
  it.each(["iPhone", "iPad", "Android 14", "Macintosh", "Silk/1.0"])("detects %s even in landscape", (userAgent) => {
    expect(isMobileBrowser({ userAgent, maxTouchPoints: 5 })).toBe(true);
  });
  it("keeps computers and touch laptops in the editor", () => {
    expect(isMobileBrowser({ userAgent: "Macintosh", maxTouchPoints: 0 })).toBe(false);
    expect(isMobileBrowser({ userAgent: "Windows NT", maxTouchPoints: 10 })).toBe(false);
  });
  it("is MonkeyMoa Film branded and points nobody to an app store", () => {
    render(<MobileBlocker />);
    expect(screen.getByRole("heading", { name: "Your browser needs an update" })).toBeTruthy();
    expect(screen.getByText(/MonkeyMoa Film is a local-first video editor for phones, tablets and computers/)).toBeTruthy();
    expect(screen.getByText(/Update your browser, then open this page again/)).toBeTruthy();
    expect(screen.queryByText(/on a computer to edit/i)).toBeNull();
    expect(screen.queryByRole("link", { name: "App Store" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Google Play" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Open ?Reel/);
  });
  it("supports phone editing instead of asking people to move to a computer", async () => {
    const blocker = await import("node:fs").then(fs => fs.readFileSync(new URL("./MobileBlocker.tsx", import.meta.url), "utf8"));
    expect(blocker).not.toMatch(/on a computer to edit|desktop browsers/i);
  });
  it("only blocks a browser that cannot run the editor, not a phone", () => {
    const main = readFileSync(new URL("../main.tsx", import.meta.url), "utf8");
    expect(main).toContain("const blocked = !isDesktop && !supportsBrowserEditing();");
    expect(main).not.toContain("mobile || (!isDesktop");
    expect(main).not.toContain("MobileBlocker mobile={mobile}");
  });
});
