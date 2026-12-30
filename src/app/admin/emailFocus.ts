// "Change the words" on a launch opens Settings › Email sender on that very email.
import type { TemplateKey } from "./emailDefaults";

let wanted: TemplateKey | null = null;
export const wantedEmail = () => wanted;
export const clearWantedEmail = () => { wanted = null; };
export function openEmailWords(id: TemplateKey) {
  wanted = id;
  window.location.hash = "#settings/notifications";
}
