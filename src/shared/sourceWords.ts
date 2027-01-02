// The owner's side of visitSources.ts: what each source is called on screen, older orders named right, and the tags on
// the shop's own email links. Shoppers never download this file.
import { isErrand, sourceName, sourceOfHost, tidyHost } from "./visitSources";

/** Names that a capital letter alone doesn't put right. */
const LABELS: Record<string, string> = {
  direct: "Typed in",
  chatgpt: "ChatGPT",
  deepseek: "DeepSeek",
  meta_ai: "Meta AI",
  shop_email: "Your shop's emails",
  twitter: "X (Twitter)",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
  link_page: "Your link page",
  duckduckgo: "DuckDuckGo",
};

/** A source as the owner reads it: "ChatGPT", "X (Twitter)", "artmetropole.com". */
export function sourceLabel(written: unknown): string {
  const name = sourceName(written);
  if (!name || name === "(not set)") return "Unknown";
  if (Object.hasOwn(LABELS, name)) return LABELS[name];
  if (name.includes(".")) return tidyHost(name);
  // A stored address lost its full stops; a name someone gave a link keeps its spaces.
  if (/^[a-z0-9-]+( [a-z0-9-]+)* (com|org|net|info|blog|shop|art|co|io|ca|us|uk|it|fr|de|es|nl|be|ch|at|eu|jp|au)$/.test(name)) return name.replace(/^www /, "").replace(/ /g, ".");
  return name.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
}

/** What the rule before 2 January 2027 would have called this site. Only used to spot an order it named wrongly. */
function oldNameOfHost(host: string): string {
  const s = host.trim().toLowerCase().replace("www.", "");
  for (const n of ["google", "instagram", "facebook"]) if (s.includes(n)) return n;
  if (s.includes("twitter") || s.includes("t.co")) return "twitter";
  for (const n of ["tiktok", "pinterest"]) if (s.includes(n)) return n;
  return s;
}

/**
 * The right name for a saved order: `saved` unless the page it came from (`referrer`, "chatgpt.com/c/…") shows that the
 * old rule got it wrong. Nothing is rewritten; every screen reads orders through this.
 */
export function correctedSource(saved: unknown, referrer?: unknown): string {
  const name = sourceName(saved), host = String(referrer ?? "").split("/")[0];
  return host && !isErrand(host) && oldNameOfHost(host) === String(saved ?? "").trim().toLowerCase() ? sourceOfHost(host) : name;
}

/** A link in one of the shop's own emails, tagged so a visit and its order are credited to that email. */
export function emailLink(url: string, email: string): string {
  const u = new URL(url);
  u.searchParams.set("utm_source", "shop_email");
  u.searchParams.set("utm_medium", "email");
  u.searchParams.set("utm_campaign", email);
  return u.toString();
}
