/**
 * Plain-data settings for a clip cutout. Kept apart from the rendering engine so
 * project serialization can validate the stored settings without pulling the
 * worker/MediaPipe side of background removal into the load path.
 */
import type { Clip, Timeline } from "../types/timeline";
import type { Project } from "../types/project";

export type BackgroundMode =
  | "blur"
  | "color"
  | "image"
  | "video"
  | "transparent";

export interface BackgroundRemovalSettings {
  enabled: boolean;
  mode: BackgroundMode;
  blurAmount: number;
  backgroundColor: string;
  backgroundImageUrl?: string;
  backgroundVideoUrl?: string;
  edgeBlur: number;
  threshold: number;
}

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundRemovalSettings = {
  enabled: false,
  mode: "blur",
  blurAmount: 15,
  backgroundColor: "#00ff00",
  edgeBlur: 3,
  threshold: 0.7,
};

const BACKGROUND_MODES: readonly BackgroundMode[] = [
  "blur",
  "color",
  "image",
  "video",
  "transparent",
];

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function isImageUrl(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 20_000_000;
}

/**
 * Coerce a stored value to a complete settings object. Returns undefined for
 * anything that is not a settings-like object (so the project stays clean).
 * Idempotent: an already-normalized object is returned by reference.
 */
export function normalizeBackgroundRemovalSettings(
  value: unknown,
): BackgroundRemovalSettings | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  if (typeof raw.enabled !== "boolean") return undefined;

  const next: BackgroundRemovalSettings = {
    enabled: raw.enabled,
    mode: BACKGROUND_MODES.includes(raw.mode as BackgroundMode)
      ? (raw.mode as BackgroundMode)
      : DEFAULT_BACKGROUND_SETTINGS.mode,
    blurAmount: clampNumber(raw.blurAmount, DEFAULT_BACKGROUND_SETTINGS.blurAmount, 0, 50),
    backgroundColor:
      typeof raw.backgroundColor === "string" && raw.backgroundColor.length > 0 && raw.backgroundColor.length <= 64
        ? raw.backgroundColor
        : DEFAULT_BACKGROUND_SETTINGS.backgroundColor,
    edgeBlur: clampNumber(raw.edgeBlur, DEFAULT_BACKGROUND_SETTINGS.edgeBlur, 0, 20),
    threshold: clampNumber(raw.threshold, DEFAULT_BACKGROUND_SETTINGS.threshold, 0, 1),
  };
  if (isImageUrl(raw.backgroundImageUrl)) next.backgroundImageUrl = raw.backgroundImageUrl;
  if (isImageUrl(raw.backgroundVideoUrl)) next.backgroundVideoUrl = raw.backgroundVideoUrl;

  // Keep the existing reference when nothing was corrected so callers can
  // cheaply detect "already normalized".
  try {
    const keys = Object.keys(raw);
    if (keys.length === Object.keys(next).length && keys.every((key) => key in next) &&
      JSON.stringify(raw) === JSON.stringify(next)) {
      return raw as unknown as BackgroundRemovalSettings;
    }
  } catch {
    // Fall through to the normalized copy for values that cannot be serialized.
  }
  return next;
}

/** Structural check for action validation; key order and optional URLs are fine. */
export function isBackgroundRemovalSettings(value: unknown): value is BackgroundRemovalSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const raw = value as Record<string, unknown>;
  return (
    typeof raw.enabled === "boolean" &&
    BACKGROUND_MODES.includes(raw.mode as BackgroundMode) &&
    typeof raw.blurAmount === "number" && Number.isFinite(raw.blurAmount) &&
    typeof raw.backgroundColor === "string" &&
    typeof raw.edgeBlur === "number" && Number.isFinite(raw.edgeBlur) &&
    typeof raw.threshold === "number" && Number.isFinite(raw.threshold)
  );
}

function normalizeTimelineBackgroundRemoval(timeline: Timeline): Timeline {
  if (!timeline || !Array.isArray(timeline.tracks)) return timeline;
  let timelineChanged = false;
  const tracks = timeline.tracks.map((track) => {
    if (!Array.isArray(track.clips)) return track;
    let clipsChanged = false;
    const clips = track.clips.map((clip) => {
      if (!Object.prototype.hasOwnProperty.call(clip, "backgroundRemoval")) return clip;
      const normalized = normalizeBackgroundRemovalSettings(clip.backgroundRemoval);
      if (normalized === clip.backgroundRemoval) return clip;
      clipsChanged = true;
      if (!normalized) {
        const { backgroundRemoval: _dropped, ...rest } = clip;
        void _dropped;
        return rest as Clip;
      }
      return { ...clip, backgroundRemoval: normalized };
    });
    if (!clipsChanged) return track;
    timelineChanged = true;
    return { ...track, clips };
  });
  return timelineChanged ? { ...timeline, tracks } : timeline;
}

/**
 * Project-load migration for stored cutouts. Repairs/clamps malformed values
 * (and drops ones that are not settings at all). Idempotent: a clean project is
 * returned by reference.
 */
export function normalizeProjectBackgroundRemoval(project: Project): Project {
  const timeline = normalizeTimelineBackgroundRemoval(project.timeline);
  let sequencesChanged = false;
  const sequences = Array.isArray(project.sequences)
    ? project.sequences.map((sequence) => {
        const next = normalizeTimelineBackgroundRemoval(sequence.timeline);
        if (next === sequence.timeline) return sequence;
        sequencesChanged = true;
        return { ...sequence, timeline: next };
      })
    : project.sequences;
  if (timeline === project.timeline && !sequencesChanged) return project;
  return {
    ...project,
    timeline,
    ...(sequencesChanged ? { sequences } : {}),
  };
}
