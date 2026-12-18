import "../../../test/install-local-storage-mock";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Project } from "@openreel/core";
import { createEmptyProject } from "../../../stores/project/project-helpers";
import { useProjectStore } from "../../../stores/project-store";
import { useUIStore } from "../../../stores/ui-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useInspectorNavigationStore } from "../../../stores/inspector-navigation-store";
import { useEditorWorkspaceStore } from "../../../stores/editor-workspace-store";
import { useEngineStore } from "../../../stores/engine-store";
import { useNotificationStore } from "../../../stores/notification-store";
import { applyCreatorCutout, type CreatorCutoutProgress } from "../../../services/creator-kit";
import { CreatorKitPanel } from "./CreatorKitPanel";

vi.mock("../../../services/creator-kit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../services/creator-kit")>();
  return { ...actual, applyCreatorCutout: vi.fn() };
});

const cutoutMock = vi.mocked(applyCreatorCutout);
const clipId = "creator-clip";
const trackId = "creator-track";

function seed(type: "video" | "image" | "audio" = "video"): Project {
  const empty = createEmptyProject("Creator Kit panel test");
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
        clips: [{
          id: clipId, mediaId: "creator-media", trackId, startTime: 0, duration: 4, inPoint: 0, outPoint: 4,
          effects: [], audioEffects: [], volume: 1, keyframes: [],
          transform: { position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, rotation: 0, anchor: { x: 0.5, y: 0.5 }, opacity: 1 },
        }],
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
  useEngineStore.getState().getTitleEngine()?.loadTextClips([]);
  useTimelineStore.setState({ playheadPosition: 2, playbackState: "paused", playbackLockedReason: null });
  useUIStore.setState({ exportState: { isExporting: false, progress: 0, phase: "" }, effectApplicationClipId: null });
  useUIStore.getState().clearSelection();
  useNotificationStore.getState().clearAll();
  return project;
}

function selectClip(): void {
  useUIStore.getState().select({ type: "clip", id: clipId, trackId });
}

beforeEach(() => {
  cutoutMock.mockReset();
  useEditorWorkspaceStore.setState({ section: "creator", graphicsTab: "shapes" });
  useInspectorNavigationStore.getState().clearRequest();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useUIStore.getState().clearSelection();
  useInspectorNavigationStore.getState().clearRequest();
  useTimelineStore.setState({ playbackLockedReason: null });
  useProjectStore.getState().actionHistory.clear();
  useNotificationStore.getState().clearAll();
});

describe("CreatorKitPanel selection conditions", () => {
  it("tells the user nothing is selected and offers a one-click route to Media", () => {
    seed();
    render(<CreatorKitPanel />);
    expect(screen.getByTestId("creator-empty-guide")).toBeInTheDocument();
    expect(screen.getByText("Nothing selected")).toBeInTheDocument();
    expect(screen.getByText("Select a clip to start")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("creator-open-media"));
    expect(useEditorWorkspaceStore.getState().section).toBe("media");
    expect(screen.queryByTestId("creator-cutout-section")).toBeNull();
  });

  it("explains an unsupported audio selection instead of showing video tools", () => {
    seed("audio");
    useUIStore.getState().select({ type: "clip", id: clipId, trackId });
    render(<CreatorKitPanel />);
    expect(screen.getByText(/Audio · voice\.wav/)).toBeInTheDocument();
    expect(screen.getByText(/work on video and image clips/)).toBeInTheDocument();
    expect(screen.queryByTestId("creator-cutout-section")).toBeNull();
    expect(screen.queryByTestId("creator-quick-edits")).toBeNull();
  });

  it("tells the user what video clip is selected and shows cutout, scene text and quick edits", () => {
    seed("video");
    selectClip();
    render(<CreatorKitPanel />);
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("interview.mp4");
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("Video");
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("0:00 – 0:04");
    expect(screen.getByRole("button", { name: "Cut out subject" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Blur background" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Replace background" })).toBeEnabled();
    expect(screen.getByTestId("creator-text-meme")).toHaveTextContent("Meme caption");
    expect(screen.getByTestId("creator-text-headline")).toHaveTextContent("Scene headline");
    for (const id of ["cuts", "youtube", "social", "looks"]) {
      expect(screen.getByTestId(`creator-group-${id}`)).toBeInTheDocument();
    }
    for (const templateId of [
      "text-kinetic-punch", "overlay-spotlight-title", "social-comment-pop", "social-countdown-lead",
      "social-facecam-frame", "branding-lower-third", "glitch-digital", "retro-vhs", "color-teal-orange", "color-warm-pop",
    ]) {
      expect(screen.getByTestId(`creator-template-${templateId}`)).toBeInTheDocument();
    }
    // Descriptions are visible, not black-box buttons.
    expect(screen.getByTestId("creator-template-text-kinetic-punch")).toHaveTextContent(/Bold text punch-in/);
    expect(screen.getByTestId("creator-cutout-transparent")).toHaveTextContent(/remove everything behind them/);
  });

  it("also offers the tools for a selected image clip", () => {
    seed("image");
    selectClip();
    render(<CreatorKitPanel />);
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("poster.png");
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("Image");
    expect(screen.getByRole("button", { name: "Cut out subject" })).toBeEnabled();
    expect(screen.getByTestId("creator-template-glitch-digital")).toBeInTheDocument();
  });
});

describe("CreatorKitPanel cutout actions", () => {
  it("shows progress while the model loads, then toasts the result", async () => {
    seed();
    selectClip();
    let finish!: (value: unknown) => void;
    let report!: (progress: CreatorCutoutProgress) => void;
    cutoutMock.mockImplementation((_clipId, _preset, onProgress) => {
      report = onProgress!;
      return new Promise((resolve) => { finish = resolve; }) as never;
    });
    render(<CreatorKitPanel />);
    fireEvent.click(screen.getByRole("button", { name: "Cut out subject" }));
    expect(cutoutMock).toHaveBeenCalledWith(clipId, "transparent", expect.any(Function));

    act(() => report({ percent: 50, label: "Loading the on-device person model…" }));
    expect(screen.getByTestId("creator-cutout-progress")).toHaveTextContent("50%");
    expect(screen.getByTestId("creator-cutout-progress")).toHaveTextContent("Loading the on-device person model…");
    expect(screen.getByRole("button", { name: "Blur background" })).toBeDisabled();

    await act(async () => {
      finish({ enabled: true, mode: "transparent", blurAmount: 15, backgroundColor: "#00ff00", edgeBlur: 3, threshold: 0.7 });
    });
    await waitFor(() => expect(screen.queryByTestId("creator-cutout-progress")).toBeNull());
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.type === "success" && item.title.includes("Cut out subject on"),
    )).toBe(true);
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.message?.includes("Effects › Background Removal"),
    )).toBe(true);
  });

  it("Replace background opens the Background Removal section for colour and image options", async () => {
    seed();
    selectClip();
    cutoutMock.mockResolvedValue({
      enabled: true, mode: "color", blurAmount: 15, backgroundColor: "#00ff00", edgeBlur: 3, threshold: 0.7,
    });
    render(<CreatorKitPanel />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Replace background" }));
    });
    expect(cutoutMock).toHaveBeenCalledWith(clipId, "color", expect.any(Function));
    expect(useInspectorNavigationStore.getState().request).toMatchObject({
      sectionId: "background-removal", clipId,
    });
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.message?.includes("pick any colour, image, or preset"),
    )).toBe(true);
  });

  it("surfaces a cutout failure as an error toast", async () => {
    seed();
    selectClip();
    cutoutMock.mockRejectedValue(new Error("model download failed"));
    render(<CreatorKitPanel />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cut out subject" }));
    });
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.type === "error" && item.message === "model download failed",
    )).toBe(true);
  });
});

describe("CreatorKitPanel scene text and hints", () => {
  it("Meme caption creates real styled text and exposes Put it behind a person / Track to subject", async () => {
    seed();
    selectClip();
    render(<CreatorKitPanel />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("creator-text-meme"));
    });
    await waitFor(() => expect(screen.getByTestId("creator-text-hint")).toBeInTheDocument());
    const selected = useUIStore.getState().selectedItems[0]!;
    const textClip = useProjectStore.getState().getTextClip(selected.id)!;
    expect(textClip.text).toBe("TOP TEXT");
    expect(textClip.style.fontWeight).toBe(900);
    expect(screen.getByTestId("creator-selection")).toHaveTextContent("TOP TEXT");

    fireEvent.click(screen.getByTestId("creator-put-behind-person"));
    expect(useInspectorNavigationStore.getState().request).toMatchObject({
      sectionId: "text-behind-subject", clipId: textClip.id,
    });

    fireEvent.click(screen.getByTestId("creator-track-to-subject"));
    expect(useInspectorNavigationStore.getState().request).toMatchObject({
      sectionId: "motion-tracking", clipId,
    });
    expect(useUIStore.getState().selectedItems[0]?.id).toBe(clipId);
    expect(useEngineStore.getState().getTitleEngine()?.getTextClip(textClip.id)).toBeDefined();
  });

  it("Scene headline creates a visible, separately styled and animated text clip", async () => {
    seed();
    selectClip();
    render(<CreatorKitPanel />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("creator-text-headline"));
    });
    await waitFor(() => expect(screen.getByTestId("creator-text-hint")).toBeInTheDocument());
    const selected = useUIStore.getState().selectedItems[0]!;
    const textClip = useProjectStore.getState().getTextClip(selected.id)!;
    expect(textClip.text).toBe("Your headline");
    expect(textClip.style.fontWeight).toBe(800);
    expect(textClip.animation?.preset).toBe("slide-up");
    expect(screen.getByTestId("creator-text-hint")).toHaveTextContent(/Put it behind a person/);
  });
});

describe("CreatorKitPanel quick edits", () => {
  it("applies a template once, shows where to tune/remove it, and undo removes it", async () => {
    seed();
    selectClip();
    render(<CreatorKitPanel />);
    fireEvent.click(screen.getByTestId("creator-template-text-kinetic-punch"));
    expect(useProjectStore.getState().getClip(clipId)?.metadata?.appliedTemplates).toHaveLength(1);
    expect(screen.getByTestId("creator-template-text-kinetic-punch")).toHaveAttribute("aria-pressed", "true");
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.type === "success" && item.message?.includes("Effects › Applied"),
    )).toBe(true);
    expect(useInspectorNavigationStore.getState().request).toMatchObject({
      sectionId: "applied-effects", clipId,
    });

    fireEvent.click(screen.getByTestId("creator-template-text-kinetic-punch"));
    expect(useProjectStore.getState().getClip(clipId)?.metadata?.appliedTemplates).toHaveLength(1);
    expect(useNotificationStore.getState().notifications.some((item) =>
      item.type === "info" && item.title.includes("already applied"),
    )).toBe(true);

    await act(async () => { await useProjectStore.getState().undo(); });
    expect(useProjectStore.getState().getClip(clipId)?.metadata?.appliedTemplates ?? []).toHaveLength(0);
  });

  it("splits at the playhead and undoes through the shared quick-edit helper", async () => {
    seed();
    selectClip();
    render(<CreatorKitPanel />);
    fireEvent.click(screen.getByTestId("creator-split-at-playhead"));
    await waitFor(() => expect(useProjectStore.getState().project.timeline.tracks[0].clips).toHaveLength(2));
    await act(async () => { await useProjectStore.getState().undo(); });
    expect(useProjectStore.getState().project.timeline.tracks[0].clips).toHaveLength(1);
  });

  it("disables Split at playhead when the playhead is outside the selected clip", () => {
    seed();
    selectClip();
    useTimelineStore.setState({ playheadPosition: 3.99 });
    render(<CreatorKitPanel />);
    expect(screen.getByTestId("creator-split-at-playhead")).toBeDisabled();
    expect(screen.getByText("Move the playhead inside this clip to split it here.")).toBeInTheDocument();
  });

  it("Reaction sticker opens Graphics on the Stickers tab", () => {
    seed();
    selectClip();
    render(<CreatorKitPanel />);
    fireEvent.click(screen.getByTestId("creator-reaction-sticker"));
    const workspace = useEditorWorkspaceStore.getState();
    expect(workspace.section).toBe("graphics");
    expect(workspace.graphicsTab).toBe("stickers");
  });

  it("shows a locked-track notice and disables destructive edits", () => {
    const project = seed();
    useProjectStore.setState({
      project: {
        ...project,
        timeline: {
          ...project.timeline,
          tracks: project.timeline.tracks.map((track) => ({ ...track, locked: true })),
        },
      },
    });
    selectClip();
    render(<CreatorKitPanel />);
    expect(screen.getByText(/track is locked/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cut out subject" })).toBeDisabled();
    expect(screen.getByTestId("creator-template-text-kinetic-punch")).toBeDisabled();
    expect(screen.getByTestId("creator-split-at-playhead")).toBeDisabled();
  });
});
