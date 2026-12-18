import { useCallback } from "react";
import { ANALYTICS_ENABLED } from "../config/features";

type EventProperties = Record<string, string | number | boolean | null>;

/**
 * MonkeyMoa Film sends no product analytics.
 *
 * The upstream OpenReel hook initialised an analytics client from build-time
 * keys. This build keeps the hook's shape so existing call sites continue to
 * compile, but never reads a key, never imports an analytics client and never
 * opens a network connection. `isEnabled` is always false.
 */
export function useAnalytics() {
  const track = useCallback((_event: string, _properties?: EventProperties) => {
    if (!ANALYTICS_ENABLED) return;
  }, []);

  const identify = useCallback((_userId: string, _properties?: EventProperties) => {
    if (!ANALYTICS_ENABLED) return;
  }, []);

  return { track, identify, isEnabled: ANALYTICS_ENABLED };
}

export const AnalyticsEvents = {
  PROJECT_CREATED: "project_created",
  PROJECT_OPENED: "project_opened",
  PROJECT_EXPORTED: "project_exported",
  CLIP_ADDED: "clip_added",
  TEXT_ADDED: "text_added",
  EFFECT_APPLIED: "effect_applied",
  PARTICLE_EFFECT_ADDED: "particle_effect_added",
  TEMPLATE_USED: "template_used",
} as const;
