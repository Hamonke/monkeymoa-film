import { useEffect, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@openreel/ui";
import { version as webVersion } from "../../../package.json";

import { version as desktopVersion } from "../../../../desktop/package.json";
import { useT } from "@openreel/i18n/react";

export const OPENREEL_REPO_URL = "https://github.com/augani/openreel-video";
export const OPENREEL_LICENSE_URL = "https://github.com/Augani/openreel-video/blob/main/LICENSE";
const LICENSE_URL = OPENREEL_LICENSE_URL;

function runtimeLabel(): string {
  return typeof window !== "undefined" && window.openreel?.platform === "desktop" ? "Desktop app" : "Browser";
}

interface AboutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Brand, local-first storage notes, licence and upstream attribution. */
export function AboutDialog({ open, onOpenChange }: AboutDialogProps) {
  const desktop = window.openreel?.platform === "desktop";
  const [nativeVersion, setNativeVersion] = useState(desktopVersion);
  useEffect(() => {
    if (!open || !desktop) return;
    let active = true;
    window.openreel?.mcp?.getAppInfo?.().then(info => {
      if (active && info.appVersion) setNativeVersion(info.appVersion);
    }).catch(() => {});
    return () => { active = false; };
  }, [desktop, open]);
  const t = useT();
  const link = (href: string, label: string) => (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    </Button>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="about-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              width={28}
              height={28}
              className="rounded-lg"
            />
            {t("About MonkeyMoa Film")}
          </DialogTitle>
          <DialogDescription>{t("Local-first video editing. Your media stays on this device.")}</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-[12px]">
          <dt className="text-fg-muted">{t("Version")}</dt>
          <dd className="text-fg" data-testid="about-version">{desktop ? nativeVersion : webVersion}</dd>
          <dt className="text-fg-muted">{t("Running as")}</dt>
          <dd className="text-fg">{t(runtimeLabel())}</dd>
          <dt className="text-fg-muted">{t("Licence")}</dt>
          <dd className="text-fg">
            <a className="underline decoration-fg-muted underline-offset-2 hover:text-accent" href={LICENSE_URL} target="_blank" rel="noopener noreferrer">
              MIT
            </a>
          </dd>
        </dl>
        <section className="rounded-md border border-border bg-bg-2 p-3 text-[11px] leading-5 text-fg-2" aria-label={t("Local-first and private")}>
          <h3 className="text-xs font-semibold text-fg">{t("No account. Nothing is uploaded.")}</h3>
          <p className="mt-1">
            {t("Projects autosave in this browser. Use Backup → Project backups for a complete .oreelpack with your media; Save project keeps a lightweight .oreel file that references this browser's media. Older .openreel files open too.")}
          </p>
        </section>
        <section className="rounded-md border border-border bg-bg-2 p-3 text-[11px] leading-5 text-fg-2" aria-label={t("Upstream attribution")}>
          <h3 className="text-xs font-semibold text-fg">{t("Built on OpenReel Video (MIT)")}</h3>
          <p className="mt-1">
            {t("MonkeyMoa Film is an independent fork and is not affiliated with or endorsed by the OpenReel Video project. OpenReel Video is Copyright © 2024–2026 Augustus Otu and Contributors, licensed under the MIT License.")}
          </p>
          <a
            className="mt-1 inline-block break-all font-medium text-accent underline decoration-accent/40 underline-offset-2"
            href={OPENREEL_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            https://github.com/augani/openreel-video
          </a>
        </section>
        <div className="flex flex-wrap gap-2 pt-1">
          {link(OPENREEL_REPO_URL, t("OpenReel Video source (MIT)"))}
          {link(LICENSE_URL, t("Upstream MIT licence"))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
