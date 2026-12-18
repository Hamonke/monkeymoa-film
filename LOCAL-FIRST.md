# MonkeyMoa Film — local-first build

MonkeyMoa Film is the MonkeyMoa deployment of the OpenReel Video browser editor.
This document records what was switched off for the deployment and where the
switches live. Internal package names, protocol IDs, storage keys, environment
variable names and the `.oreel` / `.openreel` project extensions are unchanged
for compatibility.

## One switch for the online surfaces

`apps/web/src/config/features.ts`:

```ts
export const ONLINE_FEATURES_ENABLED: boolean = false;
export const ANALYTICS_ENABLED: boolean = false;
```

These are intentionally typed as `boolean` so the bundled UI keeps the same
shape as upstream and can be re-enabled without removing code. The code paths
remain in the repository; the UI entry points are gone in this build.

### Hidden / disabled entry points

| Surface | Where the switch is applied |
| --- | --- |
| AI assist chat, BYO-key AI connection dialog | `Toolbar.tsx` (mode toggle, dialog), `EditorMenuBar.tsx` (View → AI assist), `EditorInterface.tsx` (chat/changes panels, compact AI tab), `EditorActionRail.tsx` (AI Editor chat button, AI Generate rail tool), `MobileEditorHeader.tsx` (AI button), `App.tsx` (KieAI poller host) |
| AI generation (KieAI) | `EditorActionRail.tsx` / `EditorInterface.tsx`; the `ai` workspace section falls back to Media if it was persisted |
| Collaboration rooms and invite links | `Toolbar.tsx` (avatars, Collaborate button, dialog), `EditorMenuBar.tsx` (File → Collaborate…), `useCollabInvite.ts` (invite links are not consumed) |
| AI Editor, API keys, MCP settings tabs | `settings/SettingsDialog.tsx`, `settings/GeneralPanel.tsx` (AI Connections section) |
| Account / AI settings tab in the workspace panel | `WorkspaceSettingsPanel.tsx` |
| Cloud template reads, uploads and deletes | `services/template-cloud-service.ts` (all methods return empty/false before any fetch) |
| BYO-key Text to speech (ElevenLabs) in the Audio workspace | `components/editor/AssetsPanel.tsx` (tab/button hidden; a stale `tts` source falls back to Voiceover) |
| Cloud share viewer links | `hooks/use-router.ts` retires `#/share/...` to the welcome screen |
| App-store / phone download prompts | `components/MobileBlocker.tsx` (no external store links) |
| Desktop download nudge on welcome | `components/welcome/WelcomeScreen.tsx` (removed) |
| PostHog analytics | `hooks/useAnalytics.ts` is a no-op; it never reads a key, never imports `posthog-js` and reports `isEnabled: false`. `.env.example` documents that no keys exist. |

`SharePage.tsx` and the upstream chat / collaboration / generation components
are still on disk for upstream compatibility, but there is no UI entry point
that opens them in this build.

## Phones and tablets

Supported mobile browsers are no longer blocked: `main.tsx` only shows
`MobileBlocker` when the browser cannot provide canvas/Blob editing APIs at all.
`usePhoneEditor()` selects the existing phone workspace for coarse-pointer phones
in portrait (`max-width: 600px`) and landscape (`max-height: 500px`). The phone
UI includes project home, preview transport, pinch-zoom timeline, tool dock,
Tools/Captions/Export sheets, and project-menu Save/Open/Project backups.

## Data and storage

- The working project autosaves to IndexedDB in this browser profile (same
  storage keys as upstream, including `openreel-*`).
- Media blobs, thumbnails and waveforms live in this browser profile as well.
- **File → Save project…** writes a `.oreel` project JSON to a folder you pick.
  Opening also accepts `.openreel` files. Clearing browser data can remove
  autosaves and local media, so keep a project file for work you care about.
- **Backup** packages the project with its media in `.oreelpack` for moving
  between computers.
- No editor feature in this build uploads imported media or project data to
  MonkeyMoa. Model files for optional on-device helpers (for example local
  auto-captions) may be fetched on first use.

## Analytics

The upstream PostHog client initialisation has been removed from
`apps/web/src/hooks/useAnalytics.ts`. `track()` and `identify()` are no-ops and
`isEnabled` is always `false`; the `posthog-js` package is no longer imported
anywhere, so it is tree-shaken out of the production bundle. No analytics key
is present in the repository.

## Attribution

Built on OpenReel Video (MIT) — https://github.com/augani/openreel-video.
The upstream MIT copyright notice is preserved in `LICENSE`; see `NOTICE` and
the in-app **About MonkeyMoa Film** dialog. MonkeyMoa Film is not affiliated with
or endorsed by the OpenReel Video project.
