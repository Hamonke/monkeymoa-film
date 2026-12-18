import { useT } from "@openreel/i18n/react";

export function isMobileBrowser(device: Pick<Navigator, "userAgent" | "maxTouchPoints"> & {
  userAgentData?: { mobile?: boolean };
}): boolean {
  // iPadOS can request a desktop UA even in portrait. A small browser window
  // alone is never evidence that an editor should lose access to a project.
  return device.userAgentData?.mobile === true ||
    /Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini|Silk\//i.test(device.userAgent) ||
    (/Macintosh/i.test(device.userAgent) && device.maxTouchPoints > 1);
}

export function supportsBrowserEditing(): boolean {
  try {
    return typeof Blob !== "undefined" && typeof File !== "undefined" &&
      typeof URL.createObjectURL === "function" &&
      Boolean(document.createElement("canvas").getContext("2d"));
  } catch {
    return false;
  }
}

export function MobileBlocker({ mobile }: { mobile: boolean }) {
  const t = useT();
  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#081b12] text-[#f4eee1]">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-7 py-10">
        <img
          src={`${import.meta.env.BASE_URL}favicon.svg`}
          width={68}
          height={68}
          alt="MonkeyMoa Film"
          className="rounded-2xl"
        />
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-[#9fc7a9]">
          MonkeyMoa Film
        </p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight">
          {mobile ? t("Open MonkeyMoa Film on a computer to edit") : t("Your browser needs an update")}
        </h1>
        <p className="mt-4 text-base leading-6 text-[#bbbfc9]">
          {t("MonkeyMoa Film is a local-first video editor for desktop browsers. Your media stays on your device — no account needed.")}
        </p>
        {mobile && (
          <p className="mt-4 text-sm leading-6 text-[#9aa79e]">
            {t("Open this page on a computer in a current desktop browser to start editing.")}
          </p>
        )}
      </div>
    </main>
  );
}
