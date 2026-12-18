import { useMemo, useState, type ReactNode } from "react";
import { ScrollArea, cn } from "@openreel/ui";
import {
  ArrowRight,
  Check,
  Image as ImageIcon,
  Layers,
  Loader2,
  MousePointerClick,
  Plus,
  Scissors,
  Smile,
  Sparkles,
  Target,
  Type,
  UserRound,
  Wand2,
} from "lucide-react";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";
import { useProjectStore } from "../../../stores/project-store";
import { useUIStore } from "../../../stores/ui-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useEditorWorkspaceStore } from "../../../stores/editor-workspace-store";
import { useInspectorNavigationStore } from "../../../stores/inspector-navigation-store";
import { toast } from "../../../stores/notification-store";
import { canQuickEditAtPlayhead } from "../quick-edit";
import {
  CREATOR_CUTOUT_ACTIONS,
  CREATOR_SCENE_TEXT,
  CREATOR_TEMPLATE_ENTRIES,
  CREATOR_TEMPLATE_GROUPS,
  addCreatorSceneText,
  applyCreatorCutout,
  applyCreatorTemplate,
  formatCreatorSpan,
  getAvailableCreatorTemplate,
  isCreatorTemplateApplied,
  resolveCreatorSelection,
  splitCreatorClip,
  type CreatorCutoutPreset,
  type CreatorCutoutProgress,
  type CreatorSceneTextKind,
  type CreatorSelection,
  type CreatorTrackedSource,
  type CreatorVisualTarget,
} from "../../../services/creator-kit";
import type { Project } from "@openreel/core";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-bg-1";
const primaryButton =
  `inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-[12px] font-semibold text-accent-fg transition-colors hover:bg-accent/90 disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;
const secondaryButton =
  `inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-bg-2 px-3 text-[12px] font-semibold text-fg-2 transition-colors hover:border-accent/40 hover:bg-bg-3 hover:text-fg disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

function findSourceClip(project: Project, clipId: string): CreatorTrackedSource | null {
  for (const track of project.timeline.tracks) {
    const clip = track.clips.find((candidate) => candidate.id === clipId);
    if (!clip) continue;
    const media = project.mediaLibrary.items.find((item) => item.id === clip.mediaId);
    if (media?.type !== "video") return null;
    return { clipId: clip.id, trackId: track.id, name: media.name };
  }
  return null;
}

function KitSection({
  icon,
  title,
  description,
  children,
  testId,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section className="rounded-xl border border-border bg-bg-1 p-3" data-testid={testId}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border border-accent/25 bg-accent/10 text-accent" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-5 text-fg">{title}</h3>
          <p className="mt-0.5 text-[11px] leading-4 text-fg-3">{description}</p>
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function SelectionBanner({ selection }: { selection: CreatorSelection }) {
  const t = useT();
  if (selection.kind === "visual") {
    const { target } = selection;
    const cutout = target.clip.backgroundRemoval;
    return (
      <div role="status" data-testid="creator-selection" className="rounded-xl border border-accent/25 bg-accent/5 p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
          <MousePointerClick size={12} aria-hidden />
          {t("Selected clip")}
        </div>
        <p className="mt-1 truncate text-[13px] font-semibold leading-5 text-fg" title={target.name}>{target.name}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-fg-3">
          <span className="rounded-full border border-border bg-bg-2 px-1.5 py-0.5 font-medium text-fg-2">
            {target.mediaType === "video" ? t("Video") : t("Image")}
          </span>
          <span>{formatCreatorSpan(target.startTime)} – {formatCreatorSpan(target.startTime + target.duration)}</span>
          {cutout?.enabled && (
            <span className="rounded-full bg-accent/15 px-1.5 py-0.5 font-medium text-accent">
              {t("Cutout on")}
            </span>
          )}
          {target.locked && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-medium text-amber-400">
              {t("Track locked")}
            </span>
          )}
        </div>
      </div>
    );
  }
  if (selection.kind === "text") {
    return (
      <div role="status" data-testid="creator-selection" className="rounded-xl border border-accent/25 bg-accent/5 p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
          <MousePointerClick size={12} aria-hidden />
          {t("Selected clip")}
        </div>
        <p className="mt-1 truncate text-[13px] font-semibold leading-5 text-fg" title={selection.textClip.text}>
          {t("Title")} · {selection.textClip.text}
        </p>
        <p className="mt-1 text-[10.5px] leading-4 text-fg-3">
          {t("Text clip · {start} – {end}", {
            start: formatCreatorSpan(selection.textClip.startTime),
            end: formatCreatorSpan(selection.textClip.startTime + selection.textClip.duration),
          })}
        </p>
      </div>
    );
  }
  if (selection.kind === "multiple") {
    return (
      <div role="status" data-testid="creator-selection" className="rounded-xl border border-border bg-bg-2/60 p-3">
        <p className="text-[12px] font-semibold text-fg">{t("{count} clips selected", { count: selection.count })}</p>
        <p className="mt-1 text-[11px] leading-4 text-fg-3">
          {t("Creator Kit works on one clip at a time. Click a single video or image clip to use its tools.")}
        </p>
      </div>
    );
  }
  if (selection.kind === "other") {
    return (
      <div role="status" data-testid="creator-selection" className="rounded-xl border border-border bg-bg-2/60 p-3">
        <p className="truncate text-[12px] font-semibold text-fg">{t("Selected")} · {selection.label}</p>
        <p className="mt-1 text-[11px] leading-4 text-fg-3">
          {t("Creator Kit's cutout, scene text and quick looks work on video and image clips.")}
        </p>
      </div>
    );
  }
  return (
    <div role="status" data-testid="creator-selection" className="rounded-xl border border-dashed border-border bg-bg-2/40 p-3">
      <p className="text-[12px] font-semibold text-fg">{t("Nothing selected")}</p>
      <p className="mt-1 text-[11px] leading-4 text-fg-3">
        {t("Select a video or image clip on the timeline to see its Creator Kit tools.")}
      </p>
    </div>
  );
}

function EmptyGuide() {
  const t = useT();
  const setSection = useEditorWorkspaceStore((state) => state.setSection);
  return (
    <section className="rounded-xl border border-border bg-bg-1 p-3.5" data-testid="creator-empty-guide">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent" aria-hidden>
          <Sparkles size={15} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold text-fg">{t("Select a clip to start")}</h3>
          <p className="mt-0.5 text-[11px] leading-4 text-fg-3">
            {t("One video or photo unlocks cutout, scene text and quick social edits.")}
          </p>
        </div>
      </div>
      <ol className="mt-3 space-y-2">
        {[
          t("Add a video or photo to the project."),
          t("Click the clip on the timeline so it is selected."),
          t("Come back to Creator Kit — its tools now act on that clip."),
        ].map((step, index) => (
          <li key={index} className="flex items-start gap-2 text-[11.5px] leading-4 text-fg-2">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-border bg-bg-2 text-[10px] font-semibold text-fg-3">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={cn(primaryButton, "mt-3")}
        onClick={() => setSection("media")}
        data-testid="creator-open-media"
      >
        <ImageIcon size={14} aria-hidden />
        {t("Open Media to add or pick a clip")}
      </button>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {[
          [<Layers size={13} key="layers" aria-hidden />, t("Cutout")],
          [<Type size={13} key="type" aria-hidden />, t("Scene text")],
          [<Scissors size={13} key="cut" aria-hidden />, t("Quick edits")],
        ].map(([icon, label], index) => (
          <span key={index} className="flex items-center gap-1.5 rounded-lg border border-border bg-bg-2/60 px-2 py-1.5 text-[10.5px] font-medium text-fg-2">
            {icon}
            {label}
          </span>
        ))}
      </div>
    </section>
  );
}

function SceneTextHint({
  textClipId,
  text,
  source,
  isFresh,
}: {
  textClipId: string;
  text: string;
  source: CreatorTrackedSource | null;
  isFresh: boolean;
}) {
  const t = useT();
  const setSection = useEditorWorkspaceStore((state) => state.setSection);

  const putBehindPerson = () => {
    useInspectorNavigationStore.getState().requestSection("text-behind-subject", textClipId);
    toast.info(
      t("Text Behind Subject is open in Effects"),
      t("Turn on “Place Behind Subject” to tuck this text behind people in the shot."),
    );
  };
  const trackToSubject = () => {
    if (!source) return;
    useUIStore.getState().select({ type: "clip", id: source.clipId, trackId: source.trackId });
    useInspectorNavigationStore.getState().requestSection("motion-tracking", source.clipId);
    toast.info(
      t("Motion Tracking is open for {name}", { name: source.name }),
      t("Draw the region to follow, choose this title as the target, then press Apply."),
    );
  };

  return (
    <KitSection
      icon={<Type size={15} />}
      title={isFresh ? t("Your scene text is selected") : t("Make this text part of the scene")}
      description={t("“{text}” — edit the wording in the Text tab.", { text })}
      testId="creator-text-hint"
    >
      <div className="grid gap-2">
        <button
          type="button"
          onClick={putBehindPerson}
          className={cn(secondaryButton, "justify-between text-left")}
          data-testid="creator-put-behind-person"
        >
          <span className="flex min-w-0 items-center gap-2">
            <UserRound size={14} className="shrink-0 text-accent" aria-hidden />
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-fg">{t("Put it behind a person")}</span>
              <span className="block text-[10px] font-normal text-fg-3">{t("Effects › Text Behind Subject")}</span>
            </span>
          </span>
          <ArrowRight size={13} className="shrink-0 text-fg-3" aria-hidden />
        </button>
        <button
          type="button"
          onClick={trackToSubject}
          disabled={!source}
          className={cn(secondaryButton, "justify-between text-left")}
          data-testid="creator-track-to-subject"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Target size={14} className="shrink-0 text-accent" aria-hidden />
            <span className="min-w-0">
              <span className="block text-[12px] font-semibold text-fg">{t("Track to subject")}</span>
              <span className="block truncate text-[10px] font-normal text-fg-3">
                {source ? t("Follow a region in {name} · Effects › Motion Tracking", { name: source.name }) : t("Add a video underneath this text first")}
              </span>
            </span>
          </span>
          <ArrowRight size={13} className="shrink-0 text-fg-3" aria-hidden />
        </button>
      </div>
      <p className="mt-2.5 text-[10.5px] leading-4 text-fg-3">
        {t("Behind Subject places the text behind the person in the footage. Motion Tracking follows a region you draw and attaches this text to it.")}
      </p>
      <button
        type="button"
        onClick={() => setSection("media")}
        className={cn(focusRing, "mt-2 text-[11px] font-medium text-accent hover:underline")}
      >
        {t("Add cutouts or templates to a video or image clip instead")}
      </button>
    </KitSection>
  );
}

export function CreatorKitPanel() {
  const t = useT();
  const project = useProjectStore((state) => state.project);
  const selectedItems = useUIStore((state) => state.selectedItems);
  const playhead = useTimelineStore((state) => state.playheadPosition);
  const playbackLocked = useTimelineStore((state) => Boolean(state.playbackLockedReason));
  const exporting = useUIStore((state) => state.exportState.isExporting);

  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<CreatorCutoutProgress | null>(null);
  const [lastSceneText, setLastSceneText] = useState<{
    textClipId: string;
    sourceClipId: string;
  } | null>(null);

  const selection = useMemo(
    () => resolveCreatorSelection(project, selectedItems),
    [project, selectedItems],
  );
  const target: CreatorVisualTarget | null =
    selection.kind === "visual" ? selection.target : null;
  const cutoutSettings = target?.clip.backgroundRemoval;
  const activeCutoutMode = cutoutSettings?.enabled ? cutoutSettings.mode : null;
  const locked = Boolean(target?.locked);
  const disabled = !target || locked || exporting || playbackLocked || busy !== null;
  const canSplit = Boolean(
    target && canQuickEditAtPlayhead(target.clip, playhead, project.settings.frameRate),
  );
  const appliedTemplates = target?.clip.metadata?.appliedTemplates ?? [];

  const runCutout = async (preset: CreatorCutoutPreset) => {
    if (!target || disabled) return;
    setBusy(`cutout:${preset}`);
    setProgress({ percent: 2, label: translateNow("Starting cutout…") });
    try {
      await applyCreatorCutout(target.clipId, preset, (next) => setProgress(next));
      const title = preset === "transparent"
        ? t("Cut out subject on")
        : preset === "blur"
          ? t("Background blurred")
          : t("Background replaced");
      const message = preset === "color"
        ? t("The Background Removal section is open — pick any colour, image, or preset.")
        : t("Tune edge smoothing or switch modes in Effects › Background Removal.");
      toast.success(title, message);
      if (preset === "color") {
        useInspectorNavigationStore.getState().requestSection("background-removal", target.clipId);
      }
    } catch (error) {
      toast.error(
        t("Could not cut out the background"),
        error instanceof Error ? error.message : t("Please try again."),
      );
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const runSceneText = async (kind: CreatorSceneTextKind) => {
    if (!target || disabled) return;
    setBusy(kind);
    try {
      const created = await addCreatorSceneText(kind, {
        clipId: target.clipId,
        trackId: target.trackId,
      });
      if (!created) {
        toast.error(
          t("Could not add the text"),
          t("Try again, or add text from Text & captions."),
        );
        return;
      }
      setLastSceneText({ textClipId: created.textClipId, sourceClipId: created.sourceClipId });
      toast.success(
        kind === "meme" ? t("Meme caption added") : t("Scene headline added"),
        t("The text is selected now — use “Put it behind a person” or “Track to subject” below."),
      );
    } catch (error) {
      toast.error(
        t("Could not add the text"),
        error instanceof Error ? error.message : t("Please try again."),
      );
    } finally {
      setBusy(null);
    }
  };

  const runSplit = async () => {
    if (!target || disabled || !canSplit) return;
    setBusy("split");
    try {
      const result = await splitCreatorClip(target.clipId);
      if (result.success) {
        toast.success(t("Clip split at the playhead"), t("Both halves are on the timeline."));
      } else if (!result.skipped) {
        toast.error(t("Could not split the clip"), result.error ?? t("Try moving the playhead inside this clip."));
      }
    } finally {
      setBusy(null);
    }
  };

  const addTemplate = (templateId: string) => {
    if (!target || disabled) return;
    const result = applyCreatorTemplate(templateId, target.clipId);
    if (!result.ok) {
      toast.error(t("Could not apply the template"), result.error);
      return;
    }
    if (result.alreadyApplied) {
      toast.info(
        t("{name} is already applied", { name: result.name }),
        t("Tune its controls or remove it in Effects › Applied — no duplicate was added."),
      );
    } else {
      toast.success(
        t("{name} added", { name: result.name }),
        t("Tune its controls or remove it in Effects › Applied."),
      );
    }
    useInspectorNavigationStore.getState().requestSection("applied-effects", target.clipId);
  };

  const openStickers = () => {
    const workspace = useEditorWorkspaceStore.getState();
    workspace.setGraphicsTab("stickers");
    workspace.setSection("graphics");
    toast.info(
      t("Stickers & emoji are open"),
      t("Pick one in Graphics › Stickers to drop it at the playhead."),
    );
  };

  const openCutoutSettings = () => {
    if (!target) return;
    useInspectorNavigationStore.getState().requestSection("background-removal", target.clipId);
  };

  let textSource: CreatorTrackedSource | null = null;
  if (selection.kind === "text") {
    const preferred = lastSceneText?.textClipId === selection.textClip.id
      ? findSourceClip(project, lastSceneText.sourceClipId)
      : null;
    textSource = preferred ?? selection.sourceVideo;
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg-1" data-testid="creator-kit">
      <header className="shrink-0 border-b border-border px-3.5 pb-3 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-accent" aria-hidden>
              <Wand2 size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold leading-5 text-fg">{t("Creator Kit")}</h2>
              <p className="mt-0.5 text-[11px] leading-4 text-fg-3">
                {t("Cutouts, scene text and quick social edits.")}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-border bg-bg-2 px-2 py-0.5 text-[10px] font-medium text-fg-3">
            {t("On device")}
          </span>
        </div>
      </header>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3.5 p-3.5">
          <SelectionBanner selection={selection} />

          {target ? (
            <>
              {target.locked && (
                <p role="note" className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-2 text-[11px] leading-4 text-amber-300">
                  {t("This clip's track is locked. Unlock it in the timeline to edit.")}
                </p>
              )}

              <KitSection
                icon={<Layers size={15} />}
                title={t("Cut out a layer")}
                description={t("Separate the person from the scene with the built-in background removal engine. Everything runs on this device.")}
                testId="creator-cutout-section"
              >
                <div className="grid gap-2">
                  {CREATOR_CUTOUT_ACTIONS.map((action) => {
                    const active = activeCutoutMode === action.preset;
                    const actionBusy = busy === `cutout:${action.preset}`;
                    return (
                      <button
                        key={action.preset}
                        type="button"
                        aria-label={t(action.label)}
                        aria-pressed={active}
                        data-testid={`creator-cutout-${action.preset}`}
                        onClick={() => void runCutout(action.preset)}
                        disabled={disabled}
                        className={cn(
                          "flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-50",
                          focusRing,
                          active
                            ? "border-accent/60 bg-accent/10"
                            : "border-border bg-bg-2/60 hover:border-accent/40 hover:bg-bg-2",
                        )}
                      >
                        <span className="flex min-w-0 items-start gap-2.5">
                          <span className={cn(
                            "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border",
                            active ? "border-accent/40 bg-accent/15 text-accent" : "border-border bg-bg-1 text-fg-3",
                          )}>
                            {actionBusy
                              ? <Loader2 size={13} className="animate-spin" aria-hidden />
                              : action.preset === "transparent"
                                ? <UserRound size={13} aria-hidden />
                                : action.preset === "blur"
                                  ? <Layers size={13} aria-hidden />
                                  : <ImageIcon size={13} aria-hidden />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold leading-4 text-fg">{t(action.label)}</span>
                            {actionBusy && progress ? (
                              <span role="status" aria-live="polite" className="mt-0.5 block text-[10.5px] leading-4 text-accent">
                                {progress.label} · {Math.round(progress.percent)}%
                              </span>
                            ) : (
                              <span className="mt-0.5 block text-[10.5px] leading-4 text-fg-3">{t(action.description)}</span>
                            )}
                          </span>
                        </span>
                        {active && <Check size={14} className="mt-1 shrink-0 text-accent" aria-hidden />}
                      </button>
                    );
                  })}
                </div>

                {busy?.startsWith("cutout:") && progress && (
                  <div role="status" aria-live="polite" className="mt-2.5" data-testid="creator-cutout-progress">
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-fg-3">
                      <span className="truncate">{progress.label}</span>
                      <span>{Math.round(progress.percent)}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bg-2">
                      <div
                        className="h-full rounded-full bg-accent transition-[width] duration-200"
                        style={{ width: `${Math.max(3, Math.min(100, progress.percent))}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[10px] leading-3.5 text-fg-3">
                      {t("First cutout loads the on-device person model (about 15 seconds) and caches it for next time.")}
                    </p>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={openCutoutSettings}
                    disabled={disabled}
                    className={cn(focusRing, "inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline disabled:opacity-50")}
                    data-testid="creator-open-background-removal"
                  >
                    {t("Background Removal settings")}
                    <ArrowRight size={12} aria-hidden />
                  </button>
                  {activeCutoutMode && (
                    <span className="text-[10px] text-fg-3">
                      {t("On")} · {t(activeCutoutMode === "transparent" ? "Transparent" : activeCutoutMode === "blur" ? "Blur" : activeCutoutMode === "color" ? "Color" : activeCutoutMode === "image" ? "Image" : "Video")}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[10.5px] leading-4 text-fg-3">
                  {t("Edge smoothing, colour, image and video backgrounds live in Effects › Background Removal.")}
                </p>
              </KitSection>

              <KitSection
                icon={<Type size={15} />}
                title={t("Scene text")}
                description={t("Add styled, fully editable text at the playhead inside this clip. It lands on its own text row.")}
                testId="creator-scene-text-section"
              >
                <div className="grid gap-2">
                  {(["meme", "headline"] as const).map((kind) => {
                    const def = CREATOR_SCENE_TEXT[kind];
                    const actionBusy = busy === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-label={t(def.label)}
                        data-testid={`creator-text-${kind}`}
                        onClick={() => void runSceneText(kind)}
                        disabled={disabled}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-bg-2/60 p-2.5 text-left transition-colors hover:border-accent/40 hover:bg-bg-2 disabled:pointer-events-none disabled:opacity-50",
                          focusRing,
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className={cn(
                            "grid h-9 w-9 shrink-0 place-items-center rounded-md border border-border bg-bg-1 text-fg",
                            kind === "meme" ? "text-[13px] font-black tracking-tight" : "text-[12px] font-bold tracking-tight",
                          )} aria-hidden>
                            {actionBusy ? <Loader2 size={14} className="animate-spin" /> : "Aa"}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold leading-4 text-fg">
                              {actionBusy ? t("Adding…") : t(def.label)}
                            </span>
                            <span className="mt-0.5 block text-[10.5px] leading-4 text-fg-3">{t(def.description)}</span>
                          </span>
                        </span>
                        <Plus size={14} className="shrink-0 text-fg-3" aria-hidden />
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2.5 text-[10.5px] leading-4 text-fg-3">
                  {t("New text is selected right away. This panel then shows “Put it behind a person” and “Track to subject” shortcuts.")}
                </p>
              </KitSection>

              <KitSection
                icon={<Scissors size={15} />}
                title={t("Quick edits")}
                description={t("One-click templates from OpenReel's editing engine. They stay editable, and clicking one twice won't stack duplicates.")}
                testId="creator-quick-edits"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-fg-3">
                    {t("Templates for this {type}", { type: target.mediaType })}
                  </span>
                  {appliedTemplates.length > 0 && (
                    <span className="text-[10px] text-fg-3">{t("{count} applied on this clip", { count: appliedTemplates.length })}</span>
                  )}
                </div>

                {CREATOR_TEMPLATE_GROUPS.map((group) => {
                  const entries = CREATOR_TEMPLATE_ENTRIES
                    .filter((entry) => entry.group === group.id)
                    .map((entry) => ({ entry, template: getAvailableCreatorTemplate(entry.templateId, target.mediaType) }))
                    .filter((item) => item.template !== undefined);
                  if (entries.length === 0 && group.id !== "social") return null;
                  return (
                    <div key={group.id} className="mt-3" data-testid={`creator-group-${group.id}`}>
                      <h4 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-fg-3">{t(group.title)}</h4>
                      <p className="mt-0.5 text-[10.5px] leading-4 text-fg-3">{t(group.description)}</p>
                      <div className="mt-1.5 grid gap-1.5">
                        {group.id === "social" && (
                          <button
                            type="button"
                            onClick={openStickers}
                            data-testid="creator-reaction-sticker"
                            className={cn(
                              "flex w-full items-start justify-between gap-2 rounded-lg border border-dashed border-border bg-bg-2/40 p-2.5 text-left transition-colors hover:border-accent/40 hover:bg-bg-2",
                              focusRing,
                            )}
                          >
                            <span className="flex min-w-0 items-start gap-2">
                              <Smile size={14} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                              <span className="min-w-0">
                                <span className="block text-[11.5px] font-semibold leading-4 text-fg">{t("Reaction sticker · emoji & stickers")}</span>
                                <span className="mt-0.5 block text-[10.5px] leading-4 text-fg-3">
                                  {t("Opens Graphics › Stickers. Pick one to drop it at the playhead.")}
                                </span>
                              </span>
                            </span>
                            <ArrowRight size={13} className="mt-1 shrink-0 text-fg-3" aria-hidden />
                          </button>
                        )}
                        {entries.map(({ entry, template }) => {
                          const applied = isCreatorTemplateApplied(target.clip, entry.templateId);
                          return (
                            <button
                              key={entry.templateId}
                              type="button"
                              data-testid={`creator-template-${entry.templateId}`}
                              aria-pressed={applied}
                              onClick={() => addTemplate(entry.templateId)}
                              disabled={disabled}
                              className={cn(
                                "group flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors disabled:pointer-events-none disabled:opacity-50",
                                focusRing,
                                applied
                                  ? "border-accent/50 bg-accent/5"
                                  : "border-border bg-bg-2/60 hover:border-accent/40 hover:bg-bg-2",
                              )}
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-[11.5px] font-semibold leading-4 text-fg">{template!.name}</span>
                                <span className="mt-0.5 block text-[10.5px] leading-4 text-fg-3">{template!.description}</span>
                              </span>
                              {applied
                                ? <span className="mt-0.5 shrink-0 rounded-full bg-accent/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-accent">{t("Added")}</span>
                                : <Plus size={13} className="mt-1 shrink-0 text-fg-3 transition-colors group-hover:text-accent" aria-hidden />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                <div className="mt-3 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => void runSplit()}
                    disabled={disabled || !canSplit || busy !== null}
                    data-testid="creator-split-at-playhead"
                    className={cn(secondaryButton, "justify-center")}
                  >
                    {busy === "split" ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Scissors size={14} aria-hidden />}
                    {busy === "split" ? t("Splitting…") : t("Split at playhead")}
                  </button>
                  <p className="mt-1.5 text-[10.5px] leading-4 text-fg-3">
                    {target.locked
                      ? t("Unlock this track to split the clip.")
                      : canSplit
                        ? t("Cuts this clip at the playhead, just like the Quick edit bar.")
                        : t("Move the playhead inside this clip to split it here.")}
                  </p>
                </div>
                <p className="mt-2.5 text-[10.5px] leading-4 text-fg-3">
                  {t("Tune or remove anything you add in Effects › Applied, or undo with Ctrl/⌘+Z.")}
                </p>
              </KitSection>
            </>
          ) : selection.kind === "text" ? (
            <SceneTextHint
              textClipId={selection.textClip.id}
              text={selection.textClip.text}
              source={textSource}
              isFresh={lastSceneText?.textClipId === selection.textClip.id}
            />
          ) : (
            <EmptyGuide />
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
