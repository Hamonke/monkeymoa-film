import "../../test/install-local-storage-mock";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AboutDialog } from "./AboutDialog";

afterEach(() => cleanup());

describe("About MonkeyMoa Film", () => {
  it("shows the MonkeyMoa name, local-first storage note and MonkeyMoa copyright without the upstream notice UI", () => {
    render(<AboutDialog open onOpenChange={() => {}} />);

    expect(screen.getByText("About MonkeyMoa Film")).toBeInTheDocument();
    expect(screen.getByText(/Projects autosave in this browser/)).toBeInTheDocument();
    expect(screen.getByText(/No account\. Nothing is uploaded\./)).toBeInTheDocument();
    expect(screen.getByText(/Copyright © 2026 MonkeyMoa\. All rights reserved/)).toBeInTheDocument();
    expect(screen.queryByText("Built on OpenReel Video (MIT)")).toBeNull();
    expect(screen.queryByText(/Augustus Otu/)).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
