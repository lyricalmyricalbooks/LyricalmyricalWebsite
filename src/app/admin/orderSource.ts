// What brought an order's shopper, for the admin's screens and the orders spreadsheet.
import { correctedSource } from "../../shared/sourceWords";
import { mediumOfSource } from "../../shared/visitSources";
import { cleanAcquisition, type Acquisition } from "../lib/visitSource";

/**
 * How an order's shopper arrived, with the source named right. Until 2 January 2027 a visit from ChatGPT, Pinterest,
 * Reddit or Copilot was saved as "twitter" and one from Gmail or Gemini as "google"; the page it came from was saved
 * beside it, so the name is corrected here each time an order is read. The saved order is never rewritten.
 */
export function orderCameFrom(order: any): Acquisition | null {
  const a = cleanAcquisition(order?.acquisition);
  if (!a) return null;
  // A tagged link or an ad said its own name, whatever page it was on.
  const source = a.campaign || a.term || a.clickId ? correctedSource(a.source) : correctedSource(a.source, a.referrer);
  if (source === a.source) return a;
  const medium = a.clickId || !a.medium || a.campaign ? a.medium : mediumOfSource(source) || a.medium;
  return { ...a, source, ...(medium ? { medium } : {}) };
}
