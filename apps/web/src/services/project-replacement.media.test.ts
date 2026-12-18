import "../test/install-local-storage-mock";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaItem } from "@openreel/core";

const mocks = vi.hoisted(() => ({ loadProjectMedia: vi.fn() }));
vi.mock("./media-storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./media-storage")>();
  return { ...actual, loadProjectMedia: mocks.loadProjectMedia };
});

import { activateOpenedProject } from "./project-replacement";
import { projectManager } from "./project-manager";
import { useProjectStore } from "../stores/project-store";
import { useTimelineStore } from "../stores/timeline-store";
import { useUIStore } from "../stores/ui-store";
import { createEmptyProject } from "../stores/project/project-helpers";

const original = createEmptyProject("Current edit");

function openedProjectWithPlaceholder() {
  const project = createEmptyProject("Chosen file");
  const item = {
    id: "media-1",
    name: "clip.mp4",
    type: "video",
    fileHandle: null,
    blob: null,
    // A data URL thumbnail skips video-element thumbnail regeneration in jsdom.
    thumbnailUrl: "data:image/png;base64,AA==",
    waveformData: null,
    isPlaceholder: true,
    metadata: { duration: 3, width: 640, height: 360, frameRate: 30, codec: "avc", sampleRate: 0, channels: 0, audioTrackCount: 0, fileSize: 4, hasVideo: true, hasAudio: false },
  } as unknown as MediaItem;
  project.mediaLibrary.items.push(item);
  return project;
}

beforeEach(() => {
  mocks.loadProjectMedia.mockReset().mockResolvedValue([]);
  useProjectStore.setState({ hasOpenProject: true, project: original });
  useTimelineStore.setState({ playbackLockedReason: null, playheadPosition: 5 });
  useUIStore.setState({ exportState: { ...useUIStore.getState().exportState, isExporting: false } });
  vi.spyOn(useProjectStore.getState(), "forceSave").mockResolvedValue();
  projectManager.releaseCurrentFileHandle();
});
afterEach(() => {
  vi.restoreAllMocks();
  projectManager.releaseCurrentFileHandle();
});

describe("opening a saved project restores media this browser still stores", () => {
  it("rehydrates the placeholder from IndexedDB instead of showing it offline", async () => {
    const incoming = openedProjectWithPlaceholder();
    const storedBlob = new Blob(["video"], { type: "video/mp4" });
    mocks.loadProjectMedia.mockResolvedValue([{ id: "media-1", projectId: incoming.id, blob: storedBlob }]);

    await activateOpenedProject({ project: incoming, fileHandle: null }, original.id);

    const loaded = useProjectStore.getState().project;
    expect(loaded.id).toBe(incoming.id);
    expect(mocks.loadProjectMedia).toHaveBeenCalledWith(incoming.id);
    expect(loaded.mediaLibrary.items[0].blob).toBe(storedBlob);
    expect(loaded.mediaLibrary.items[0].isPlaceholder).toBe(false);
  });

  it("keeps the placeholder when another browser has no stored media for this project", async () => {
    const incoming = openedProjectWithPlaceholder();

    await activateOpenedProject({ project: incoming, fileHandle: null }, original.id);

    const loaded = useProjectStore.getState().project;
    expect(mocks.loadProjectMedia).toHaveBeenCalledWith(incoming.id);
    expect(loaded.mediaLibrary.items[0].blob).toBeNull();
    expect(loaded.mediaLibrary.items[0].isPlaceholder).toBe(true);
  });
});
