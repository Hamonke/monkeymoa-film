import {
  getBackgroundRemovalEngine,
  initializeBackgroundRemovalEngine,
  type BackgroundRemovalSettings,
  type Project,
} from "@openreel/core";

/**
 * Project → background-removal engine hydration.
 *
 * The engine's settings map is only a render cache. The clip field
 * (`clip.backgroundRemoval`) is the source of truth, so every project change
 * (load, recovery, undo/redo, action) pushes it into the engine and brings the
 * on-device person model up when any clip has a cutout enabled. Preview fast
 * paths check the engine's ready state, so they keep working after a reload.
 */

let trackedClipIds = new Set<string>();
let activeSettings = new Map<string, BackgroundRemovalSettings>();
let pendingInitialization: Promise<void> | null = null;
let requestedImageUrl: string | null = null;

function invalidatePreview(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("openreel:preview-invalidate"));
  }
}

function syncBackgroundImage(
  engine: NonNullable<ReturnType<typeof getBackgroundRemovalEngine>>,
): void {
  const url = [...activeSettings.values()].find(
    (settings) => settings.enabled && settings.mode === "image" && settings.backgroundImageUrl,
  )?.backgroundImageUrl ?? null;
  if (!url) {
    requestedImageUrl = null;
    return;
  }
  if (requestedImageUrl === url) return;
  requestedImageUrl = url;
  void engine.setBackgroundImage(url)
    .then(() => invalidatePreview())
    .catch((error) => {
      console.warn("[Creator Kit] Could not load the replacement background image:", error);
      if (requestedImageUrl === url) requestedImageUrl = null;
    });
}

export function syncProjectBackgroundRemoval(project: Project): void {
  const settingsByClip = new Map<string, BackgroundRemovalSettings>();
  for (const track of project.timeline?.tracks ?? []) {
    for (const clip of track.clips) {
      if (clip.backgroundRemoval) settingsByClip.set(clip.id, clip.backgroundRemoval);
    }
  }

  let engine = getBackgroundRemovalEngine();
  if (engine) {
    for (const clipId of trackedClipIds) {
      if (!settingsByClip.has(clipId)) engine.clearSettings(clipId);
    }
  }
  trackedClipIds = new Set(settingsByClip.keys());
  activeSettings = settingsByClip;
  if (!engine && settingsByClip.size > 0) engine = initializeBackgroundRemovalEngine();
  if (!engine) return;

  let needsModel = false;
  for (const [clipId, settings] of settingsByClip) {
    engine.setSettings(clipId, settings);
    if (settings.enabled) needsModel = true;
  }
  if (!needsModel) return;

  if (!engine.isInitialized()) {
    if (!pendingInitialization) {
      pendingInitialization = engine.initialize()
        .then(() => {
          const current = getBackgroundRemovalEngine();
          if (current) syncBackgroundImage(current);
          invalidatePreview();
        })
        .catch((error) => {
          console.warn("[Creator Kit] Cutout model could not initialize:", error);
        })
        .finally(() => {
          pendingInitialization = null;
        });
    }
    return;
  }
  syncBackgroundImage(engine);
}
