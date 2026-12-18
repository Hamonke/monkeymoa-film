/**
 * Product-level feature switches. Keep disabled features wired behind these
 * constants so they can be restored without reviving stale navigation paths.
 */
export const MOTION_CREATOR_ENABLED = false;

/**
 * MonkeyMoa Film is a local-first build of the editor. The account, cloud,
 * collaboration and AI-chat surfaces below are upstream OpenReel features that
 * stay in the source tree for compatibility, but are switched off in the
 * browser UI for this deployment (see `LOCAL-FIRST.md` at the repo root).
 */
export const ONLINE_FEATURES_ENABLED: boolean = false;

/**
 * Hard switch for product analytics. MonkeyMoa Film never loads PostHog and
 * `useAnalytics` is a no-op regardless of environment variables.
 */
export const ANALYTICS_ENABLED: boolean = false;
