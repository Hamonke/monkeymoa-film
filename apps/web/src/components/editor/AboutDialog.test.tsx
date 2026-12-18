import "../../test/install-local-storage-mock";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AboutDialog } from "./AboutDialog";

afterEach(() => cleanup());

describe("About MonkeyMoa Film", () => {
  it("shows the MonkeyMoa name, local-first storage note and upstream attribution", () => {
    render(<AboutDialog open onOpenChange={() => {}} />);

    expect(screen.getByText("About MonkeyMoa Film")).toBeInTheDocument();
    expect(screen.getByText("Built on OpenReel Video (MIT)")).toBeInTheDocument();
    expect(screen.getByText(/Projects autosave in this browser/)).toBeInTheDocument();
    expect(screen.getByText(/No account\. Nothing is uploaded\./)).toBeInTheDocument();
    expect(screen.getByText(/not affiliated with or endorsed by the OpenReel Video project/)).toBeInTheDocument();
    expect(screen.getByText(/Copyright © 2024–2026 Augustus Otu and Contributors/)).toBeInTheDocument();

    const links = screen.getAllByRole("link");
    expect(links.some((link) => link.getAttribute("href") === "https://github.com/augani/openreel-video")).toBe(true);
    expect(links.some((link) => link.getAttribute("href") === "https://github.com/Augani/openreel-video/blob/main/LICENSE")).toBe(true);
  });
});
