import { useEffect, useState } from "react";
import { inStudioPreview } from "./trackingSample";

/** The moment of a page Studio asked its preview to show (previewBridge.ts, SHOW_STEP); always "" for shoppers. */
export function usePreviewStep(): string {
  const [step, setStep] = useState("");
  useEffect(() => {
    if (!inStudioPreview()) return;
    const on = (e: Event) => setStep(String((e as CustomEvent).detail || ""));
    window.addEventListener("fm:studio-show-step", on);
    return () => window.removeEventListener("fm:studio-show-step", on);
  }, []);
  return step;
}
