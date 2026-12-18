import { describe, expect, it } from "vitest";
import type { Project } from "../types/project";
import { normalizeProjectStoredFields } from "../storage/project-serializer";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  isBackgroundRemovalSettings,
  normalizeBackgroundRemovalSettings,
  normalizeProjectBackgroundRemoval,
} from "./background-removal-settings";

const projectWithCutout = (backgroundRemoval: unknown): Project =>
  ({
    id: "p",
    name: "Cutout test",
    createdAt: 0,
    modifiedAt: 0,
    settings: { width: 1920, height: 1080, frameRate: 30, sampleRate: 48000, channels: 2 },
    mediaLibrary: { items: [] },
    timeline: {
      duration: 4,
      subtitles: [],
      markers: [],
      tracks: [
        {
          id: "t",
          type: "video",
          name: "V1",
          clips: [
            {
              id: "clip",
              mediaId: "m",
              trackId: "t",
              startTime: 0,
              duration: 4,
              inPoint: 0,
              outPoint: 4,
              effects: [],
              audioEffects: [],
              transform: { position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, rotation: 0, anchor: { x: 0.5, y: 0.5 }, opacity: 1 },
              volume: 1,
              keyframes: [],
              backgroundRemoval,
            },
          ],
          transitions: [],
          locked: false,
          hidden: false,
          muted: false,
          solo: false,
        },
      ],
    },
  }) as unknown as Project;

const cutout = {
  enabled: true,
  mode: "transparent" as const,
  blurAmount: 15,
  backgroundColor: "#00ff00",
  edgeBlur: 3,
  threshold: 0.7,
};

describe("background removal persistence", () => {
  it("keeps and repairs a stored cutout on project load", () => {
    const loaded = normalizeProjectStoredFields(
      JSON.parse(JSON.stringify(projectWithCutout(cutout))) as Project,
    );
    expect(loaded.timeline.tracks[0].clips[0].backgroundRemoval).toEqual(cutout);

    const repaired = normalizeProjectStoredFields(
      projectWithCutout({ ...cutout, mode: "unicorn", blurAmount: 999, threshold: -1, extra: "drop me" }),
    );
    expect(repaired.timeline.tracks[0].clips[0].backgroundRemoval).toEqual({
      ...cutout,
      mode: "blur",
      blurAmount: 50,
      threshold: 0,
    });
  });

  it("drops malformed cutouts and is idempotent", () => {
    const broken = normalizeProjectStoredFields(projectWithCutout({ enabled: "maybe", mode: "blur" }));
    expect(broken.timeline.tracks[0].clips[0].backgroundRemoval).toBeUndefined();

    const once = normalizeProjectStoredFields(projectWithCutout(cutout));
    const twice = normalizeProjectStoredFields(once);
    expect(twice.timeline.tracks[0].clips[0].backgroundRemoval).toEqual(cutout);
    expect(normalizeProjectBackgroundRemoval(once)).toBe(once);
  });

  it("normalizes without dropping allowed modes or replacement colours", () => {
    for (const mode of ["blur", "color", "image", "transparent"] as const) {
      const value = normalizeBackgroundRemovalSettings({ ...cutout, mode, backgroundColor: "#ff0055" });
      expect(value?.mode).toBe(mode);
      expect(value?.backgroundColor).toBe("#ff0055");
      expect(isBackgroundRemovalSettings(value)).toBe(true);
    }
    expect(normalizeBackgroundRemovalSettings(null)).toBeUndefined();
    expect(normalizeBackgroundRemovalSettings({ enabled: true })).toEqual({ ...DEFAULT_BACKGROUND_SETTINGS, enabled: true });
  });
});
