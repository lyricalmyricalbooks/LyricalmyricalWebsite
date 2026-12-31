import { useSyncExternalStore } from "react";
import { DEVICE_MEDIA } from "./breakpoints";

// Whether the page is wider than a small screen, kept in step while it is resized (and while Studio switches device). For
// parts small screens never show: leaving them out keeps the page light, where a hiding class would still draw them.
const media = (small: string) => (typeof window === "undefined" ? undefined : window.matchMedia?.(small));

/** `small`: the media query of the screens that never show the part (phones unless told otherwise). */
export const useWideScreen = (small: string = DEVICE_MEDIA.mobile): boolean => useSyncExternalStore(
  (changed) => {
    const query = media(small);
    query?.addEventListener?.("change", changed);
    return () => query?.removeEventListener?.("change", changed);
  },
  () => !media(small)?.matches,
  () => true,
);
