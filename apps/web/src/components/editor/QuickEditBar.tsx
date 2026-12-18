import React, { useRef, useState } from "react";
import { Captions, Download, Scissors, Volume2, Proportions, Loader2 } from "@/icons/lucide-compat";
import { Button } from "@openreel/ui";
import { getMediaItemCapabilities } from "@openreel/core";
import { useProjectStore } from "../../stores/project-store";
import { useUIStore } from "../../stores/ui-store";
import { useTimelineStore } from "../../stores/timeline-store";
import { useInspectorNavigationStore } from "../../stores/inspector-navigation-store";
import { toast } from "../../stores/notification-store";
import { canQuickEditAtPlayhead } from "./quick-edit";
import { executeQuickEdit, quickEditLabel } from "./quick-edit-actions";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";

interface QuickEditBarProps {
  clipId: string;
  onCleanAudio: () => Promise<void>;
  isCleaningAudio: boolean;
}

export const QuickEditBar: React.FC<QuickEditBarProps> = ({
  clipId, onCleanAudio, isCleaningAudio,
}) => {
  const t = useT();
  const project = useProjectStore((state) => state.project);
  const track = project.timeline.tracks.find((candidate) => candidate.clips.some((clip) => clip.id === clipId));
  const clip = track?.clips.find((candidate) => candidate.id === clipId);
  const media = project.mediaLibrary.items.find((candidate) => candidate.id === clip?.mediaId);
  const capabilities = getMediaItemCapabilities(media);
  const canEditHere = useTimelineStore((state) => Boolean(clip &&
    canQuickEditAtPlayhead(clip, state.playheadPosition, project.settings.frameRate)));
  const playbackLocked = useTimelineStore((state) => Boolean(state.playbackLockedReason));
  const exporting = useUIStore((state) => state.exportState.isExporting);
  const applyingEffect = useUIStore((state) => state.effectApplicationClipId !== null);
  const [busy, setBusy] = useState(false);
  const editingRef = useRef(false);

  if (!clip || !track) return null;

  const disabled = track.locked || busy || exporting || playbackLocked || applyingEffect;
  const unavailableSource = media?.isPlaceholder || (!media?.blob && !media?.fileHandle);
  const openSection = (sectionId: string) => {
    useInspectorNavigationStore.getState().requestSection(sectionId, clipId);
  };
  const runEdit = async (operation: "split" | "trimStart" | "trimEnd") => {
    if (editingRef.current) return;
    editingRef.current = true;
    setBusy(true);
    try {
      const result = await executeQuickEdit(operation, clipId);
      if (!result.success && !result.skipped) {
        toast.error(
          translateNow("{label} failed", { label: quickEditLabel(operation) }),
          result.error ?? translateNow("Please try again."),
        );
      }
    } finally {
      editingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <section aria-label={t("Quick edit")} className="mb-5 rounded-lg border border-accent/25 bg-accent/5 p-3">
      <h3 className="text-sm font-semibold text-fg">{t("Quick edit")}</h3>
      <p className="mt-1 mb-3 text-xs leading-relaxed text-fg-3">
        {track.locked ? t("Unlock this track to edit the clip.") : canEditHere
          ? t("Trim at the playhead, then finish your video.")
          : t("Move the playhead inside this clip to split or trim.")}
      </p>
      <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 145px), 1fr))" }}>
        <Button onClick={() => void runEdit("split")} type="button" aria-label={t("Split here")} disabled={(disabled || !canEditHere)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{<Scissors size={14} aria-hidden />}</span>
          <span className="truncate">{t("Split here")}</span>
        </Button>
        <Button title={t("Remove the part before the playhead")} onClick={() => void runEdit("trimStart")} type="button" aria-label={t("Trim start")} disabled={(disabled || !canEditHere)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="truncate">{t("Trim start")}</span>
        </Button>
        <Button title={t("Remove the part after the playhead")} onClick={() => void runEdit("trimEnd")} type="button" aria-label={t("Trim end")} disabled={(disabled || !canEditHere)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="truncate">{t("Trim end")}</span>
        </Button>
        {capabilities.audio && <Button onClick={() => openSection("auto-captions")} type="button" aria-label={t("Add captions")} disabled={(disabled || unavailableSource)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{<Captions size={14} aria-hidden />}</span>
          <span className="truncate">{t("Add captions")}</span>
        </Button>}
        {capabilities.audio && <Button onClick={() => { if (!disabled) void onCleanAudio(); }} type="button" aria-label={(isCleaningAudio ? "Cleaning…" : "Clean audio").trim() || undefined} disabled={(disabled || isCleaningAudio || unavailableSource)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{isCleaningAudio ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Volume2 size={14} aria-hidden />}</span>
          <span className="truncate">{isCleaningAudio ? t("Cleaning…") : t("Clean audio")}</span>
        </Button>}
        {media?.type === "video" && <Button onClick={() => openSection("auto-reframe")} type="button" aria-label={t("Reframe")} disabled={(disabled || unavailableSource)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 border border-border bg-bg-2 text-fg-2 hover:bg-bg-3 hover:text-fg min-h-11 w-full justify-center text-xs">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{<Proportions size={14} aria-hidden />}</span>
          <span className="truncate">{t("Reframe")}</span>
        </Button>}
        <Button onClick={() => useUIStore.getState().openModal("export")} type="button" aria-label={t("Export video")} disabled={(exporting || playbackLocked)} className="inline-flex min-w-0 items-center gap-1.5 rounded-[7px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-8 px-3 bg-accent text-accent-fg hover:bg-accent/90 min-h-11 w-full justify-center text-xs">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">{<Download size={14} aria-hidden />}</span>
          <span className="truncate">{t("Export video")}</span>
        </Button>
      </div>
      <p className="mt-2.5 text-[11px] leading-relaxed text-fg-3" data-testid="quick-edit-effects-hint">
        {t("Cut out a layer, put text behind a person or track motion — open Creator Kit in the left rail, or the Effects tab above the clip controls.")}
      </p>
      {busy && <p role="status" className="mt-2 text-xs text-fg-3">{t("Applying edit…")}</p>}
    </section>
  );
};
