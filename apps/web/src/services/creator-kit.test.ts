import "../test/install-local-storage-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@openreel/core";
import { createEmptyProject } from "../stores/project/project-helpers";
import { useProjectStore } from "../stores/project-store";
import { useUIStore } from "../stores/ui-store";
import { useTimelineStore } from "../stores/timeline-store";
import { useEngineStore } from "../stores/engine-store";
import { useNotificationStore } from "../stores/notification-store";
import {
  CREATOR_CUTOUT_ACTIONS,
  CREATOR_SCENE_TEXT,
  CREATOR_TEMPLATE_ENTRIES,
  addCreatorSceneText,
  applyCreatorCutout,
  applyCreatorTemplate,
  creatorCutoutSettings,
  creatorSceneTextStyle,
  creatorSceneTextTiming,
  getAvailableCreatorTemplate,
  isCreatorTemplateApplied,
  resolveCreatorSelection,
} from "./creator-kit";

const engineMock = vi.hoisted(() => ({
  isInitialized: vi.fn(() => false),
  initialize: vi.fn(),
  setSettings: vi.fn(),
  clearSettings: vi.fn(),
}));

vi.mock("@openreel/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@openreel/core")>();
  return { ...actual, initializeBackgroundRemovalEngine: () => engineMock };
});

const clipId = "creator-clip";
const trackId = "creator-track";

function seed(type: "video" | "image" | "audio" = "video"): Project {
  const empty = createEmptyProject("Creator Kit test");
  const clip = {
    id: clipId,
    mediaId: "creator-media",
    trackId,
    startTime: 0,
    duration: 4,
    inPoint: 0,
    outPoint: 4,
    effects: [],
    audioEffects: [],
    volume: 1,
    keyframes: [],
    transform: { position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, rotation: 0, anchor: { x: 0.5, y: 0.5 }, opacity: 1 },
  };
  const project: Project = {
    ...empty,
    settings: { ...empty.settings, frameRate: 30, width: 1920, height: 1080 },
    mediaLibrary: {
      items: [{
        id: "creator-media",
        name: type === "video" ? "interview.mp4" : type === "image" ? "poster.png" : "voice.wav",
        type,
        blob: null,
        fileHandle: null,
        thumbnailUrl: null,
        waveformData: null,
        metadata: { duration: 4, width: type === "audio" ? 0 : 1920, height: type === "audio" ? 0 : 1080, frameRate: 30, codec: "h264", sampleRate: 48000, channels: 2, fileSize: 0 },
      }],
    },
    timeline: {
      ...empty.timeline,
      duration: 4,
      tracks: [{
        id: trackId,
        name: "V1",
        type: type === "audio" ? "audio" : "video",
        locked: false,
        hidden: false,
        muted: false,
        solo: false,
        transitions: [],
        clips: [clip],
      }],
    },
  };
  useProjectStore.getState().actionHistory.clear();
  useProjectStore.setState({
    project,
    hasOpenProject: true,
    clipUndoStack: [],
    clipRedoStack: [],
    templateUndoStack: [],
    templateRedoStack: [],
  });
  const titleEngine = useEngineStore.getState().getTitleEngine();
  titleEngine?.loadTextClips([]);
  const graphicsEngine = useEngineStore.getState().getGraphicsEngine();
  graphicsEngine?.loadShapeClips([]);
  graphicsEngine?.loadSVGClips([]);
  graphicsEngine?.loadStickerClips([]);
  useTimelineStore.setState({ playheadPosition: 1, playbackState: "paused", playbackLockedReason: null });
  useUIStore.setState({ exportState: { isExporting: false, progress: 0, phase: "" }, effectApplicationClipId: null });
  useUIStore.getState().clearSelection();
  useNotificationStore.getState().clearAll();
  return project;
}

function selectClip(id = clipId): void {
  useUIStore.getState().select({ type: "clip", id, trackId });
}

beforeEach(() => {
  engineMock.isInitialized.mockReset().mockReturnValue(false);
  engineMock.initialize.mockReset().mockImplementation(async (onProgress?: (percent: number, label: string) => void) => {
    onProgress?.(40, "Loading model");
    onProgress?.(100, "Ready");
    engineMock.isInitialized.mockReturnValue(true);
  });
  engineMock.setSettings.mockReset();
  engineMock.clearSettings.mockReset();
});

afterEach(() => {
  useUIStore.getState().clearSelection();
  useTimelineStore.setState({ playbackLockedReason: null });
  useProjectStore.getState().actionHistory.clear();
  useNotificationStore.getState().clearAll();
  vi.restoreAllMocks();
});

describe("resolveCreatorSelection", () => {
  it("reports nothing / multiple / unsupported selections honestly", () => {
    const project = seed();
    expect(resolveCreatorSelection(project, [])).toEqual({ kind: "none" });
    expect(resolveCreatorSelection(project, [{ id: "a" }, { id: "b" }])).toEqual({ kind: "multiple", count: 2 });
    expect(resolveCreatorSelection(seed("audio"), [{ id: clipId, type: "clip" }])).toEqual({ kind: "other", label: "Audio · voice.wav" });
  });

  it("resolves one video or image clip with its name, span and lock state", () => {
    const project = seed("image");
    const selection = resolveCreatorSelection(project, [{ id: clipId, type: "clip" }]);
    expect(selection.kind).toBe("visual");
    if (selection.kind !== "visual") return;
    expect(selection.target).toMatchObject({
      clipId, trackId, mediaType: "image", name: "poster.png", startTime: 0, duration: 4, locked: false,
    });
  });

  it("resolves a text clip and the video underneath it for Track to subject", () => {
    const project = seed();
    useProjectStore.setState({
      project: {
        ...project,
        textClips: [{
          id: "title-1", trackId: "text-track", startTime: 1, duration: 2, text: "Hello",
          style: {} as never, transform: {} as never, keyframes: [],
        }],
      },
    });
    const selection = resolveCreatorSelection(useProjectStore.getState().project, [{ id: "title-1", type: "text-clip" }]);
    expect(selection.kind).toBe("text");
    if (selection.kind !== "text") return;
    expect(selection.sourceVideo).toEqual({ clipId, trackId, name: "interview.mp4" });
  });
});

describe("Creator Kit cutouts", () => {
  it("offers the three one-click modes with descriptions", () => {
    expect(CREATOR_CUTOUT_ACTIONS.map((action) => action.preset)).toEqual(["transparent", "blur", "color"]);
    for (const action of CREATOR_CUTOUT_ACTIONS) expect(action.description.length).toBeGreaterThan(10);
  });

  it("builds enabled settings for each mode while keeping existing tuning", () => {
    const current = { blurAmount: 33, edgeBlur: 7, threshold: 0.4, mode: "blur" as const };
    expect(creatorCutoutSettings(current, "transparent")).toMatchObject({
      enabled: true, mode: "transparent", blurAmount: 33, edgeBlur: 7, threshold: 0.4,
    });
    expect(creatorCutoutSettings(current, "blur")).toMatchObject({ enabled: true, mode: "blur", blurAmount: 33 });
    expect(creatorCutoutSettings(current, "color")).toMatchObject({ enabled: true, mode: "color", blurAmount: 33 });
  });

  it("initializes the on-device engine once, reports progress and persists an undoable clip cutout", async () => {
    seed();
    const progress: number[] = [];
    const settings = await applyCreatorCutout(clipId, "transparent", (step) => progress.push(step.percent));
    expect(settings).toMatchObject({ enabled: true, mode: "transparent" });
    expect(engineMock.initialize).toHaveBeenCalledTimes(1);
    expect(progress).toEqual([5, 40, 100, 100]);
    expect(useProjectStore.getState().getClip(clipId)?.backgroundRemoval).toMatchObject({ enabled: true, mode: "transparent" });

    // Let the 100 ms slider-coalescing window pass so the next mode switch is a separate undo step.
    await new Promise((resolve) => setTimeout(resolve, 120));
    // Second mode reuses the ready engine and keeps the persisted field.
    await applyCreatorCutout(clipId, "blur");
    expect(engineMock.initialize).toHaveBeenCalledTimes(1);
    expect(useProjectStore.getState().getClip(clipId)?.backgroundRemoval).toMatchObject({ enabled: true, mode: "blur" });

    await useProjectStore.getState().undo();
    expect(useProjectStore.getState().getClip(clipId)?.backgroundRemoval?.mode).toBe("transparent");
    await useProjectStore.getState().undo();
    expect(useProjectStore.getState().getClip(clipId)?.backgroundRemoval).toBeUndefined();
  });

  it("reloads a stored cutout through the project normalizer and drops it on undo", async () => {
    seed();
    const { normalizeProjectStoredFields } = await import("@openreel/core");
    await applyCreatorCutout(clipId, "transparent");
    const saved = JSON.parse(JSON.stringify(useProjectStore.getState().project)) as Project;
    const loaded = normalizeProjectStoredFields(saved);
    expect(loaded.timeline.tracks[0].clips[0].backgroundRemoval).toMatchObject({ enabled: true, mode: "transparent" });

    await useProjectStore.getState().undo();
    expect(useProjectStore.getState().getClip(clipId)?.backgroundRemoval).toBeUndefined();
  });
});

describe("Creator Kit scene text", () => {
  it("uses strong, distinct meme and headline styling", () => {
    const meme = CREATOR_SCENE_TEXT.meme;
    const headline = CREATOR_SCENE_TEXT.headline;
    expect(meme.style.color).toBe("#ffffff");
    expect(meme.style.strokeColor).toBe("#000000");
    expect(Number(meme.style.strokeWidth)).toBeGreaterThanOrEqual(8);
    expect(meme.style.fontWeight).toBe(900);
    expect(headline.style.strokeWidth).toBe(0);
    expect(headline.style.fontWeight).toBe(800);
    expect(headline.animation.preset).toBe("slide-up");
    // TextAnimationEngine slide distances are normalised (absent = its 0.2 default), never 48 px.
    expect(headline.animation.params.slideDistance).toBeUndefined();
    expect(meme.animation.preset).toBe("pop");
    expect(creatorSceneTextStyle("meme", 1080).fontSize).toBe(96);
    expect(creatorSceneTextStyle("meme", 540).fontSize).toBeLessThan(96);
  });

  it("starts at the playhead inside the clip and falls back to the clip start otherwise", () => {
    const clip = { startTime: 2, duration: 4 };
    expect(creatorSceneTextTiming(clip, 3, "meme")).toEqual({ startTime: 3, duration: 3 });
    expect(creatorSceneTextTiming(clip, 0, "meme")).toEqual({ startTime: 2, duration: 3.5 });
    expect(creatorSceneTextTiming(clip, 2 + 4, "headline")).toEqual({ startTime: 2, duration: 4 });
  });

  it("adds a styled text clip at the playhead, selects it, and undoes in one step", async () => {
    seed();
    selectClip();
    const before = useProjectStore.getState().getFullProject();
    const historyBefore = useProjectStore.getState().actionHistory.getUndoStackSize();
    const created = await addCreatorSceneText("meme", { clipId, trackId });
    expect(created).not.toBeNull();
    const clip = useProjectStore.getState().getTextClip(created!.textClipId)!;
    expect(clip.text).toBe("TOP TEXT");
    expect(clip.startTime).toBe(1);
    expect(clip.style).toMatchObject({ fontWeight: 900, color: "#ffffff", strokeColor: "#000000" });
    expect(clip.transform.position).toEqual({ x: 0.5, y: 0.17 });
    expect(clip.animation?.preset).toBe("pop");
    expect(clip.trackId).not.toBe(trackId);
    expect(useUIStore.getState().selectedItems).toEqual([
      { type: "text-clip", id: created!.textClipId, trackId: created!.trackId },
    ]);

    await useProjectStore.getState().undo();
    expect(useProjectStore.getState().getTextClip(created!.textClipId)).toBeUndefined();
    expect(useProjectStore.getState().actionHistory.getUndoStackSize()).toBe(historyBefore);
    expect(useProjectStore.getState().getFullProject().timeline.tracks.map((track) => track.id))
      .toEqual(before.timeline.tracks.map((track) => track.id));
  });

  it("adds a modern headline with its own animation", async () => {
    seed();
    selectClip();
    const created = await addCreatorSceneText("headline", { clipId, trackId });
    const clip = useProjectStore.getState().getTextClip(created!.textClipId)!;
    expect(clip.text).toBe("Your headline");
    expect(clip.style.fontWeight).toBe(800);
    expect(clip.style.strokeWidth).toBe(0);
    expect(clip.animation?.preset).toBe("slide-up");
    expect(clip.transform.position).toEqual({ x: 0.5, y: 0.44 });
  });
});

describe("Creator Kit templates", () => {
  it("curates the required templates and only returns those supported for the target", () => {
    for (const required of [
      "text-kinetic-punch", "overlay-spotlight-title", "social-comment-pop", "social-countdown-lead",
      "social-facecam-frame", "branding-lower-third", "glitch-digital", "retro-vhs", "color-teal-orange", "color-warm-pop",
    ]) {
      expect(CREATOR_TEMPLATE_ENTRIES.some((entry) => entry.templateId === required)).toBe(true);
    }
    for (const entry of CREATOR_TEMPLATE_ENTRIES) {
      expect(getAvailableCreatorTemplate(entry.templateId, "video")?.name).toBeTruthy();
      expect(getAvailableCreatorTemplate(entry.templateId, "image")?.name).toBeTruthy();
    }
    expect(getAvailableCreatorTemplate("not-a-template", "video")).toBeUndefined();
    expect(new Set(CREATOR_TEMPLATE_ENTRIES.map((entry) => entry.group))).toEqual(new Set(["cuts", "youtube", "social", "looks"]));
  });

  it("applies a curated template once (no duplicates) and undoes it", async () => {
    seed();
    selectClip();
    const first = applyCreatorTemplate("text-kinetic-punch", clipId);
    expect(first).toEqual({ ok: true, alreadyApplied: false, name: "Kinetic Punch" });
    const withTemplate = useProjectStore.getState().getClip(clipId)!;
    expect(isCreatorTemplateApplied(withTemplate, "text-kinetic-punch")).toBe(true);
    expect(withTemplate.metadata?.appliedTemplates).toHaveLength(1);

    const second = applyCreatorTemplate("text-kinetic-punch", clipId);
    expect(second).toEqual({ ok: true, alreadyApplied: true, name: "Kinetic Punch" });
    expect(useProjectStore.getState().getClip(clipId)?.metadata?.appliedTemplates).toHaveLength(1);

    await useProjectStore.getState().undo();
    expect(useProjectStore.getState().getClip(clipId)?.metadata?.appliedTemplates ?? []).toHaveLength(0);
    expect(applyCreatorTemplate("text-kinetic-punch", "missing")).toMatchObject({ ok: false });
  });
});
