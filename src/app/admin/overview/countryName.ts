// One name for a country, however it was saved: a code ("IT", on orders sent to a courier), checkout's own name or Google's.
const names = new Intl.DisplayNames(["en-CA"], { type: "region", fallback: "code" });
const ALSO: Record<string, string> = { usa: "United States", "united states of america": "United States", uk: "United Kingdom", turkey: "Türkiye", "turkiye": "Türkiye", "czech republic": "Czechia" };

export function countryName(written: unknown): string {
  const text = String(written ?? "").trim();
  if (!text || text === "(not set)") return "Not known";
  if (ALSO[text.toLowerCase()]) return ALSO[text.toLowerCase()];
  if (/^[A-Za-z]{2}$/.test(text)) { try { return names.of(text.toUpperCase()) || text; } catch { return text; } }
  return text;
}
