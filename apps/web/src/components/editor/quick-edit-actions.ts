import { useProjectStore } from "../../stores/project-store";
import { useTimelineStore } from "../../stores/timeline-store";
import { useUIStore } from "../../stores/ui-store";
import {
  splitTimelineItem,
  trimTimelineItemToPlayhead,
} from "../../utils/timeline-item-actions";
import { canQuickEditAtPlayhead } from "./quick-edit";

export type QuickEditOperation = "split" | "trimStart" | "trimEnd";

export interface QuickEditResult {
  success: boolean;
  /** The guard rejected the click (stale selection, locked track, playhead outside the clip…). */
  skipped?: boolean;
  error?: string;
}

export function quickEditLabel(operation: QuickEditOperation): string {
  return operation === "split"
    ? "Split clip"
    : operation === "trimStart"
      ? "Trim clip start"
      : "Trim clip end";
}

let editInFlight = false;

/**
 * Shared playhead edit used by QuickEditBar and Creator Kit. Every guard the
 * QuickEditBar applied lives here so both entry points behave the same.
 */
export async function executeQuickEdit(
  operation: QuickEditOperation,
  clipId: string,
): Promise<QuickEditResult> {
  if (editInFlight) return { success: false, skipped: true };

  const store = useProjectStore.getState();
  const selectedIds = useUIStore.getState().getSelectedClipIds();
  const currentTrack = store.project.timeline.tracks.find((candidate) =>
    candidate.clips.some((item) => item.id === clipId),
  );
  const currentClip = currentTrack?.clips.find((item) => item.id === clipId);
  const timeline = useTimelineStore.getState();

  if (
    !currentClip ||
    !currentTrack ||
    currentTrack.locked ||
    selectedIds.length !== 1 ||
    selectedIds[0] !== clipId ||
    useUIStore.getState().exportState.isExporting ||
    useUIStore.getState().effectApplicationClipId !== null ||
    timeline.playbackLockedReason ||
    !canQuickEditAtPlayhead(currentClip, timeline.playheadPosition, store.project.settings.frameRate)
  ) {
    return { success: false, skipped: true };
  }

  const projectId = store.project.id;
  const time = timeline.playheadPosition;
  editInFlight = true;
  timeline.pause();
  store.beginHistoryGroup(quickEditLabel(operation));
  try {
    const success = operation === "split"
      ? await splitTimelineItem(store, clipId, time)
      : await trimTimelineItemToPlayhead(store, clipId, time, operation === "trimStart");
    return success
      ? { success: true }
      : { success: false, error: "The edit could not be applied. Try moving the playhead inside the clip." };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Please try again." };
  } finally {
    if (useProjectStore.getState().project.id === projectId) store.endHistoryGroup();
    editInFlight = false;
  }
}
