# MonkeyMoa Film

**Local-first video editing in your browser — [film.monkeymoa.com](https://film.monkeymoa.com)**

MonkeyMoa Film is a full video editor that runs in the browser and keeps your work on your computer. Open it in a desktop or phone browser, import your footage, cut it on a multi-track timeline, add text, audio and effects, and export an MP4 or WebM straight to your device. No account. No upload. No install.

> **Your media stays on this device.** There is no sign-up, no cloud workspace, no collaboration room and no product analytics in this build.

## Start editing

1. Open [film.monkeymoa.com](https://film.monkeymoa.com).
2. Choose **Vertical**, **Horizontal** or **Square**, then press **Start creating** — or browse templates, start a blank project, or open a saved project from your PC.
3. Import media by dragging it in or using **Import**. It is read and processed locally in the browser.
4. Edit: trim and split clips, add text and captions, shapes and graphics, colour grading, effects, transitions, audio mixing and keyframes.
5. Open **Export** and save **MP4** (H.264/H.265) or **WebM** (VP8/VP9/AV1) to your PC. Audio exports (MP3, WAV, AAC, FLAC, OGG) and image sequences are also available.

### Saving and reopening

- **Autosave:** while you work, the current project autosaves into this browser's local storage (IndexedDB) on this computer. It shows up under **Recent projects** on the welcome screen.
- **Save project to PC:** **File → Save project…** (Ctrl/Cmd+S) writes a `.oreel` project file to a folder you choose. **File → Save project as…** writes a new copy. `.openreel` files are accepted when opening too.
- **Reopen from PC:** **File → Open project…**, or **Open project from PC** on the welcome screen.
- **Portable backup:** **Backup** (top toolbar) / **File → Project backup** packages the project and its media (`.oreelpack`) for moving to another computer. The regular `.oreel` project file references your browser-stored media.

Browser storage belongs to this browser profile. Clearing site data, using private browsing, or reinstalling the browser can remove autosaves and imported media. Keep a project file (and a backup when you need the media) for anything important. Nothing is sent to a server by the editor.

### On a phone

Supported phone browsers get a touch-first phone workspace instead of the desktop layout: a project home, a vertical preview, pinch-zoom timeline, bottom tool dock, a full **All tools** sheet, and bottom sheets for **Captions** and **Export**. The phone **Project menu** (tap the project name in the header) has **Save project**, **Open project…**, **Project backups**, rename and new project; the welcome screen's **Open project** tile opens `.oreel` / `.openreel` files. The phone layout works in portrait and landscape; rotate freely. The desktop workspace is kept for desktop browsers.

## What is in this build

- Multi-track timeline, frame-accurate trimming, split, ripple delete, snapping, undo/redo
- Live preview with GPU acceleration where the browser supports it
- Video and audio effects, colour grading and LUTs, transitions, speed controls, keyframes
- Text and caption editing, shapes, SVG, stickers, backgrounds and reusable templates
- Audio mixing, waveforms, ducking, noise reduction and voice-over recording
- Screen/camera recording, proxies, render cache, project versions, workspaces
- Export to MP4, WebM, audio formats and image sequences; timeline interchange formats
- Local autosave, `.oreel` project files, `.oreelpack` portable backups and templates

This deployment deliberately switches off the upstream online surfaces — AI chat and bring-your-own-key setup, AI generation, collaboration rooms, cloud templates/account settings, and app-store/desktop-download prompts. Core local import, editing, preview, inspector, effects, text, audio, save/open and MP4/WebM export are unchanged. See [LOCAL-FIRST.md](LOCAL-FIRST.md) for the exact switches.

## Privacy by default

- **No account.** There is no sign-in, sign-up or account panel in this build.
- **Your media is not uploaded by the editor.** Import, preview rendering, processing and export happen in your browser; saved exports go where you choose on your PC.
- **No analytics.** The upstream PostHog client is not loaded: `apps/web/src/hooks/useAnalytics.ts` is a no-op and no analytics key is read. No `VITE_PUBLIC_POSTHOG_*` variables are needed.
- **Online features are off.** `apps/web/src/config/features.ts` sets `ONLINE_FEATURES_ENABLED = false`; the upstream code stays in the tree for compatibility but its entry points are hidden or inert.
- **Local-only storage.** Projects live in IndexedDB and media blobs in this browser profile. Nothing is uploaded to MonkeyMoa.

Some optional on-device helpers (for example local auto-captions or on-device speech enhancement) can download their model files the first time you use them. The audio/video is processed in your browser, not uploaded. See the in-app **About** dialog for a quick summary of where your work is stored.

## Development

Requirements: Node.js 18+ and pnpm 8+ (the repo's `packageManager` is pnpm 11.7.0). A desktop Chrome/Edge is recommended for browser-based testing.

```bash
pnpm install

# Development server (Vite)
pnpm dev

# Type-check the browser app
pnpm --filter @openreel/web typecheck

# Targeted tests
pnpm --filter @openreel/web exec vitest run src/components/welcome src/components/MobileBlocker.test.tsx

# Production build (wasm + web)
pnpm build

# Preview the production build (after pnpm build)
pnpm --filter @openreel/web exec vite preview --host 127.0.0.1 --port 4173
```

The monorepo keeps the upstream internal package names (`@openreel/core`, `@openreel/web`, …), protocol IDs, storage keys and the `.oreel` / `.openreel` project extensions for compatibility. Only the product name and branding changed.

## Attribution and licence

**Built on OpenReel Video (MIT) — https://github.com/augani/openreel-video**

MonkeyMoa Film is an independent fork of [OpenReel Video](https://github.com/augani/openreel-video) 2.0.1 (commit `d6bbac4`), used under the MIT License. It is not affiliated with or endorsed by the OpenReel Video project or its contributors.

- Upstream copyright: Copyright (c) 2024-2026 Augustus Otu and Contributors — see [LICENSE](LICENSE) for the full MIT licence text.
- Fork-specific attribution and third-party notices: [NOTICE](NOTICE).
- Third-party assets keep their own licences (fonts, emoji artwork, bundled models, packages).

The MonkeyMoa name, logo and brand assets are MonkeyMoa branding and are not part of the OpenReel Video project. Internal package names, protocol IDs, storage keys and project file extensions were intentionally kept unchanged for compatibility.
