import { describe, it, expect } from "vitest";
import {
  getInspectorTabForSection,
  getInspectorTabOptions,
  getTabIdsForClipType,
  type InspectorClipType,
} from "./clip-tabs.config";

describe("clip-tabs.config", () => {
  it("presents Effects for video, image and text clips", () => {
    for (const type of ["video", "image", "text"] as const) {
      const options = getInspectorTabOptions(type);
      expect(options.some((option) => option.value === "effects" && option.label === "Effects")).toBe(true);
      expect(getInspectorTabForSection(type, "background-removal")).toBe("effects");
    }
    expect(getInspectorTabOptions("audio").some((option) => option.value === "effects")).toBe(false);
  });

  it("keeps animation as its own presented tab for video and image clips", () => {
    expect(getInspectorTabOptions("video")).toEqual(expect.arrayContaining([{ value: "animate", label: "Animation" }]));
    expect(getInspectorTabOptions("image")).toEqual(expect.arrayContaining([{ value: "animate", label: "Animation" }]));
    expect(getInspectorTabOptions("text")).toEqual(expect.arrayContaining([{ value: "animate", label: "Animation" }]));
  });

  it("presents every authored tab, so no effects or animation panel is hidden", () => {
    const types: InspectorClipType[] = ["video", "image", "audio", "text", "shape", "svg", "sticker"];
    for (const type of types) {
      expect(new Set(getInspectorTabOptions(type).map((option) => option.value)))
        .toEqual(new Set(getTabIdsForClipType(type)));
    }
  });

  it("routes the same retained feature to its actual presentation panel", () => {
    expect(getInspectorTabForSection("video", "keyframes")).toBe("animate");
    expect(getInspectorTabForSection("text", "keyframes")).toBe("animate");
    expect(getInspectorTabForSection("svg", "video-effects")).toBe("effects");
    expect(getInspectorTabForSection("text", "video-effects")).toBe("effects");
    expect(getInspectorTabForSection("video", "background-removal")).toBe("effects");
    expect(getInspectorTabForSection("video", "motion-tracking")).toBe("effects");
    expect(getInspectorTabForSection("image", "applied-effects")).toBe("effects");
    expect(getInspectorTabForSection("text", "text-behind-subject")).toBe("effects");
    expect(getInspectorTabForSection("svg", "svg-properties")).toBe("style");
    expect(getInspectorTabForSection("svg", "shape-properties")).toBeNull();
    expect(getInspectorTabForSection("sticker", "speed")).toBeNull();
    expect(getInspectorTabForSection(null, "transform")).toBeNull();
  });
});
