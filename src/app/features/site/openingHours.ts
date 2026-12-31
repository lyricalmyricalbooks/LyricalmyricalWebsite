// Opening hours in the header and the footer, from Text & labels › Footer › Opening hours. Pure.
/** Where the times start in "Mon to Fri 10 to 6", "Sat: 11am - 4pm" or "Sunday closed", for lines typed without a bar. */
const TIMES = /^(.*\p{L}\.?)\s*[:,]?\s+(\d{1,2}(?:[:.h]\d{2})?\s*(?:am|pm|h)?\s*(?:to|à|until|[-–])\s*\d.*|closed|fermé)$/iu;
/** Opening hours as the owner types them: one line each, "Mon to Fri 10 to 6", with a bar if they like, or just words. */
export function hourRows(text: unknown): { days: string; times: string }[] {
  return String(text ?? "").split("\n").map(line => line.trim()).filter(Boolean).map(line => {
    const found = line.includes("|") ? null : TIMES.exec(line);
    if (found) return { days: found[1].trim(), times: found[2].trim() };
    const [days, ...times] = line.split("|");
    return { days: days.trim(), times: times.join("|").trim() };
  });
}
