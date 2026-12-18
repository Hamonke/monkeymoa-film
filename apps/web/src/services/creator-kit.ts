import {
  DEFAULT_BACKGROUND_SETTINGS,
  getBuiltInEditingTemplate,
  initializeBackgroundRemovalEngine,
  type BackgroundRemovalSettings,
  type Clip,
  type EditingTemplate,
  type MediaItem,
  type Project,
  type TextAnimation,
  type TextClip,
  type TextStyle,
} from "@openreel/core";
import { useProjectStore } from "../stores/project-store";
import { useUIStore } from "../stores/ui-store";
import { useTimelineStore } from "../stores/timeline-store";
import { insertTimelineOverlay } from "../stores/project/insert-timeline-overlay";
import { executeQuickEdit, type QuickEditOperation, type QuickEditResult } from "../components/editor/quick-edit-actions";

// ─────────────────────────────────────────────────────────────────────────────
// Selection
// ─────────────────────────────────────────────────────────────────────────────

export interface CreatorSelectionItem {
  id: string;
  type?: string;
  trackId?: string;
}

export interface CreatorVisualTarget {
  clipId: string;
  trackId: string;
  trackName: string;
  mediaId: string;
  mediaType: "video" | "image";
  name: string;
  startTime: number;
  duration: number;
  locked: boolean;
  clip: Clip;
  media: MediaItem;
}

export interface CreatorTrackedSource {
  clipId: string;
  trackId: string;
  name: string;
}

export type CreatorSelection =
  | { kind: "none" }
  | { kind: "multiple"; count: number }
  | { kind: "text"; textClip: TextClip; sourceVideo: CreatorTrackedSource | null }
  | { kind: "other"; label: string }
  | { kind: "visual"; target: CreatorVisualTarget };

/** The single source of truth for "what does Creator Kit act on right now". */
export function resolveCreatorSelection(
  project: Project,
  selectedItems: readonly CreatorSelectionItem[],
): CreatorSelection {
  if (selectedItems.length === 0) return { kind: "none" };
  if (selectedItems.length > 1) return { kind: "multiple", count: selectedItems.length };

  const selected = selectedItems[0]!;
  const textClip = project.textClips?.find((clip) => clip.id === selected.id);
  if (textClip) {
    return { kind: "text", textClip, sourceVideo: findTrackedSourceForText(project, textClip) };
  }

  for (const track of project.timeline.tracks) {
    const clip = track.clips.find((candidate) => candidate.id === selected.id);
    if (!clip) continue;
    const media = project.mediaLibrary.items.find((item) => item.id === clip.mediaId);
    if (media && (media.type === "video" || media.type === "image")) {
      return {
        kind: "visual",
        target: {
          clipId: clip.id,
          trackId: track.id,
          trackName: track.name,
          mediaId: media.id,
          mediaType: media.type,
          name: media.name,
          startTime: clip.startTime,
          duration: clip.duration,
          locked: Boolean(track.locked),
          clip,
          media,
        },
      };
    }
    return { kind: "other", label: media ? `${media.type === "audio" ? "Audio" : "Clip"} · ${media.name}` : track.name };
  }

  if (project.shapeClips?.some((clip) => clip.id === selected.id)) return { kind: "other", label: "Shape clip" };
  if (project.svgClips?.some((clip) => clip.id === selected.id)) return { kind: "other", label: "SVG clip" };
  if (project.stickerClips?.some((clip) => clip.id === selected.id)) return { kind: "other", label: "Sticker clip" };
  return { kind: "other", label: "Selection" };
}

/** Pick the video under a text clip (largest time overlap) for Track to subject. */
export function findTrackedSourceForText(project: Project, textClip: Pick<TextClip, "startTime" | "duration">): CreatorTrackedSource | null {
  const textEnd = textClip.startTime + textClip.duration;
  let best: { overlap: number; source: CreatorTrackedSource } | null = null;
  for (const track of project.timeline.tracks) {
    for (const clip of track.clips) {
      const media = project.mediaLibrary.items.find((item) => item.id === clip.mediaId);
      if (media?.type !== "video") continue;
      const overlap = Math.min(textEnd, clip.startTime + clip.duration) - Math.max(textClip.startTime, clip.startTime);
      if (overlap <= 0) continue;
      if (!best || overlap > best.overlap) {
        best = { overlap, source: { clipId: clip.id, trackId: track.id, name: media.name } };
      }
    }
  }
  return best?.source ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cutout / background removal
// ─────────────────────────────────────────────────────────────────────────────

export type CreatorCutoutPreset = "transparent" | "blur" | "color";

export const CREATOR_CUTOUT_ACTIONS: readonly {
  preset: CreatorCutoutPreset;
  label: string;
  description: string;
}[] = [
  { preset: "transparent", label: "Cut out subject", description: "Keep the person and remove everything behind them." },
  { preset: "blur", label: "Blur background", description: "Keep the subject sharp and softly blur the scene." },
  { preset: "color", label: "Replace background", description: "Swap the scene for a solid colour, then pick any colour or image." },
];

/** Settings for a one-click cutout, preserving the user's existing tuning. */
export function creatorCutoutSettings(
  current: Partial<BackgroundRemovalSettings> | undefined,
  preset: CreatorCutoutPreset,
): BackgroundRemovalSettings {
  const base: BackgroundRemovalSettings = { ...DEFAULT_BACKGROUND_SETTINGS, ...(current ?? {}) };
  const mode = preset === "color" ? "color" : preset;
  return { ...base, enabled: true, mode };
}

export interface CreatorCutoutProgress {
  percent: number;
  label: string;
}

/**
 * One-click cutout: initialize the on-device background removal engine, then
 * persist the settings on the clip (undoable) so reload / export keep them.
 */
export async function applyCreatorCutout(
  clipId: string,
  preset: CreatorCutoutPreset,
  onProgress?: (progress: CreatorCutoutProgress) => void,
): Promise<BackgroundRemovalSettings> {
  const engine = initializeBackgroundRemovalEngine();
  if (!engine.isInitialized()) {
    onProgress?.({ percent: 5, label: "Loading the on-device person model…" });
    await engine.initialize((percent: number, label: string) => onProgress?.({ percent, label }));
  }
  const clip = useProjectStore.getState().getClip(clipId);
  if (!clip) throw new Error("Select a video or image clip first.");
  const next = creatorCutoutSettings(clip.backgroundRemoval, preset);
  const result = await useProjectStore.getState().setClipBackgroundRemoval(clipId, next);
  if (!result.success) {
    throw new Error(result.error?.message ?? "Could not save background removal settings.");
  }
  window.dispatchEvent(new CustomEvent("openreel:preview-invalidate"));
  onProgress?.({ percent: 100, label: "Cutout ready" });
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// Scene text
// ─────────────────────────────────────────────────────────────────────────────

export type CreatorSceneTextKind = "meme" | "headline";

interface CreatorSceneTextDef {
  label: string;
  description: string;
  text: string;
  style: Partial<TextStyle>;
  animation: TextAnimation;
  position: { x: number; y: number };
}

export const CREATOR_SCENE_TEXT: Record<CreatorSceneTextKind, CreatorSceneTextDef> = {
  meme: {
    label: "Meme caption",
    description: "All-caps, white fill with a thick black outline and shadow, pinned to the top. Edit the words in the Text tab.",
    text: "TOP TEXT",
    style: {
      fontFamily: "Inter",
      fontSize: 96,
      fontWeight: 900,
      fontStyle: "normal",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 12,
      shadowColor: "rgba(0,0,0,0.8)",
      shadowBlur: 14,
      shadowOffsetX: 0,
      shadowOffsetY: 8,
      textAlign: "center",
      verticalAlign: "middle",
      lineHeight: 1.05,
      letterSpacing: 0,
    },
    animation: {
      preset: "pop",
      params: { popOvershoot: 1.12, easing: "easeOutBack" },
      inDuration: 0.35,
      outDuration: 0.3,
    },
    position: { x: 0.5, y: 0.17 },
  },
  headline: {
    label: "Scene headline",
    description: "Clean modern headline with a soft shadow and a slide-up entrance, set in the middle of the scene. Restyle or reposition it in Text and Transform.",
    text: "Your headline",
    style: {
      fontFamily: "Inter",
      fontSize: 76,
      fontWeight: 800,
      fontStyle: "normal",
      color: "#ffffff",
      strokeColor: "#000000",
      strokeWidth: 0,
      shadowColor: "rgba(0,0,0,0.55)",
      shadowBlur: 24,
      shadowOffsetX: 0,
      shadowOffsetY: 6,
      textAlign: "center",
      verticalAlign: "middle",
      lineHeight: 1.08,
      letterSpacing: -1.5,
    },
    animation: {
      preset: "slide-up",
      // TextAnimationEngine's slideDistance is normalised (default 0.2), not pixels.
      params: { easing: "easeOutCubic" },
      inDuration: 0.45,
      outDuration: 0.35,
    },
    position: { x: 0.5, y: 0.44 },
  },
};

export function creatorSceneTextStyle(kind: CreatorSceneTextKind, projectHeight: number): Partial<TextStyle> {
  const def = CREATOR_SCENE_TEXT[kind];
  const scale = Math.min(1.5, Math.max(0.6, projectHeight / 1080));
  return { ...def.style, fontSize: Math.round((def.style.fontSize ?? 76) * scale) };
}

/**
 * Time range for a new scene text: start at the playhead when it is inside the
 * selected clip (or at the clip start when it is not), and stay near the clip.
 */
export function creatorSceneTextTiming(
  clip: Pick<Clip, "startTime" | "duration">,
  playheadPosition: number,
  kind: CreatorSceneTextKind,
): { startTime: number; duration: number } {
  const clipEnd = clip.startTime + clip.duration;
  const inside = playheadPosition >= clip.startTime && playheadPosition <= clipEnd - 0.25;
  const startTime = inside ? playheadPosition : clip.startTime;
  const remaining = Math.max(0, clipEnd - startTime);
  const target = kind === "meme" ? 3.5 : 4.5;
  return { startTime, duration: Math.max(1.5, Math.min(target, remaining > 0 ? remaining : target)) };
}

export interface CreatorSceneTextResult {
  textClipId: string;
  trackId: string;
  text: string;
  kind: CreatorSceneTextKind;
  sourceClipId: string;
  sourceTrackId: string;
  startTime: number;
  duration: number;
}

/**
 * Add a styled, animated text clip at the playhead (inside the selected
 * clip's span) on a new overlay row, in one undo group. Selects the new text.
 */
export async function addCreatorSceneText(
  kind: CreatorSceneTextKind,
  source: Pick<CreatorVisualTarget, "clipId" | "trackId">,
): Promise<CreatorSceneTextResult | null> {
  const initial = useProjectStore.getState();
  const clip = initial.getClip(source.clipId);
  if (!clip) return null;
  const def = CREATOR_SCENE_TEXT[kind];
  const playhead = useTimelineStore.getState().playheadPosition;
  const { startTime, duration } = creatorSceneTextTiming(clip, playhead, kind);
  const style = creatorSceneTextStyle(kind, initial.project.settings.height);

  const state = useProjectStore.getState();
  state.beginHistoryGroup(kind === "meme" ? "Add meme caption" : "Add scene headline");
  try {
    const created = await insertTimelineOverlay(startTime, duration, (trackId) =>
      useProjectStore.getState().createTextClip(trackId, startTime, def.text, duration, style),
    );
    if (!created) return null;
    const current = useProjectStore.getState();
    current.updateTextTransform(created.id, { position: { ...def.position } });
    current.updateTextAnimation(created.id, { ...def.animation, params: { ...def.animation.params } });
    useUIStore.getState().select({ type: "text-clip", id: created.id, trackId: created.trackId });
    if (startTime < playhead || playhead > startTime + duration - 0.05) {
      useTimelineStore.getState().seekTo(startTime);
    }
    return {
      textClipId: created.id,
      trackId: created.trackId,
      text: def.text,
      kind,
      sourceClipId: source.clipId,
      sourceTrackId: source.trackId,
      startTime,
      duration,
    };
  } finally {
    useProjectStore.getState().endHistoryGroup();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Curated editing templates
// ─────────────────────────────────────────────────────────────────────────────

export type CreatorTemplateGroupId = "cuts" | "youtube" | "social" | "looks";

export const CREATOR_TEMPLATE_GROUPS: readonly {
  id: CreatorTemplateGroupId;
  title: string;
  description: string;
}[] = [
  { id: "cuts", title: "Cuts & text", description: "Title treatments that give hooks and cuts some punch." },
  { id: "youtube", title: "YouTube", description: "The creator furniture viewers expect — names, comments, counts and facecams." },
  { id: "social", title: "Meme & social", description: "Glitch, tape and meme-format overlays for shareable edits." },
  { id: "looks", title: "Looks", description: "One-click colour grades for the whole clip." },
];

export interface CreatorTemplateEntry {
  templateId: string;
  group: CreatorTemplateGroupId;
}

/** Curated, in display order. Availability is checked against the template registry. */
export const CREATOR_TEMPLATE_ENTRIES: readonly CreatorTemplateEntry[] = [
  { templateId: "text-kinetic-punch", group: "cuts" },
  { templateId: "overlay-spotlight-title", group: "cuts" },
  { templateId: "branding-lower-third", group: "youtube" },
  { templateId: "social-comment-pop", group: "youtube" },
  { templateId: "social-countdown-lead", group: "youtube" },
  { templateId: "social-facecam-frame", group: "youtube" },
  { templateId: "branding-subscribe-tag", group: "youtube" },
  { templateId: "glitch-digital", group: "social" },
  { templateId: "retro-vhs", group: "social" },
  { templateId: "social-hashtag-strip", group: "social" },
  { templateId: "color-teal-orange", group: "looks" },
  { templateId: "color-warm-pop", group: "looks" },
  { templateId: "color-cool-bloom", group: "looks" },
];

/** A built-in template, only when it exists and supports this clip type. */
export function getAvailableCreatorTemplate(
  templateId: string,
  mediaType: "video" | "image",
): EditingTemplate | undefined {
  const template = getBuiltInEditingTemplate(templateId);
  if (!template) return undefined;
  if (template.supportedTargets && !template.supportedTargets.includes(mediaType)) return undefined;
  return template;
}

export function isCreatorTemplateApplied(clip: Pick<Clip, "metadata">, templateId: string): boolean {
  return (clip.metadata?.appliedTemplates ?? []).some((application) => application.templateId === templateId);
}

/** Apply a curated template once; the caller opens Effects › Applied for tuning. */
export function applyCreatorTemplate(
  templateId: string,
  clipId: string,
): { ok: true; alreadyApplied: boolean; name: string } | { ok: false; error: string } {
  const store = useProjectStore.getState();
  const clip = store.getClip(clipId);
  const template = getBuiltInEditingTemplate(templateId);
  if (!clip || !template) return { ok: false, error: "This template is not available for the selected clip." };
  if (isCreatorTemplateApplied(clip, templateId)) {
    return { ok: true, alreadyApplied: true, name: template.name };
  }
  const applicationId = store.applyEditingTemplate(templateId, clipId);
  if (!applicationId) return { ok: false, error: "The template could not be applied to this clip." };
  return { ok: true, alreadyApplied: false, name: template.name };
}

// ─────────────────────────────────────────────────────────────────────────────
// Misc shared helpers
// ─────────────────────────────────────────────────────────────────────────────

export function formatCreatorSpan(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export async function splitCreatorClip(clipId: string): Promise<QuickEditResult> {
  const operation: QuickEditOperation = "split";
  return executeQuickEdit(operation, clipId);
}
