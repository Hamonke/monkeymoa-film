import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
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
    render(<MobileBlocker mobile />);
    expect(screen.getByRole("heading", { name: "Open MonkeyMoa Film on a computer to edit" })).toBeTruthy();
    expect(screen.getByText("MonkeyMoa Film is a local-first video editor for desktop browsers. Your media stays on your device — no account needed.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "App Store" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Google Play" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/Open ?Reel/);
  });
});
