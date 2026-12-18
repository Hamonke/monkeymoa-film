import { isMobileBrowser } from "../components/MobileBlocker";
import { useSyncExternalStore } from "react";

// Portrait phones are narrow. Landscape phones are short: an iPhone 13 is
// 844×390 there, so a width-only test would drop the phone UI in landscape.
const PHONE_QUERY = "(max-width: 600px) and (hover: none) and (pointer: coarse), (max-height: 500px) and (hover: none) and (pointer: coarse)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function usePhoneEditor(): boolean {
  const compact = useSyncExternalStore(subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false);
  // A resized desktop browser (including touch laptops) must stay in the
  // desktop workspace. Mobile browsers use the phone UI in either orientation.
  return compact && window.openreel?.platform !== "desktop" && isMobileBrowser(navigator);
}
