// The dates of a "Dates on a line" part are the owner's own words ("May / June 2027"). This reads the last day such words cover, so the
// part can pick out what comes next by itself. Words without a year are left alone: a guess could mark the wrong date. Pure.
import { isoToTorontoLocal } from "./shopTime";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?/gi;
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const monthEnd = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** "March 3 to 5, 2027" → "2027-03-05", "May / June 2027" → "2027-06-30", "2027" → "2027-12-31"; null when no year is written. */
export function lastDayIn(words: unknown): string | null {
  const text = String(words ?? "");
  const plain = text.match(/\b((?:19|20)\d\d)-(\d\d)-(\d\d)\b/);
  if (plain && +plain[2] >= 1 && +plain[2] <= 12) return iso(+plain[1], +plain[2], Math.min(Math.max(1, +plain[3]), monthEnd(+plain[1], +plain[2])));
  const year = Number([...text.matchAll(/\b(?:19|20)\d\d\b/g)].pop()?.[0]);
  if (!year) return null;
  // Clock times and the year are numbers too, but never the day.
  const rest = text.replace(/\b\d{1,2}(?::\d\d)\s*(?:[ap]\.?m\.?)?|\b\d{1,2}\s*[ap]\.?m\b\.?/gi, " ").replace(/\b(?:19|20)\d\d\b/g, " ").replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, "$1");
  const months = [...rest.matchAll(MONTH)], last = months.pop();
  if (!last) return iso(year, 12, 31);
  const month = MONTHS.indexOf(last[1].slice(0, 3).toLowerCase()) + 1;
  const after = [...rest.slice(last.index! + last[0].length).matchAll(/\b\d{1,2}\b/g)].pop()?.[0];
  const before = rest.slice(0, last.index).match(/\b(\d{1,2})\s*(?:of\s+)?$/)?.[1];
  const day = Number(after ?? before), end = monthEnd(year, month);
  return iso(year, month, day >= 1 && day <= end ? day : end);
}

/** Which of these dates comes next: the soonest that isn't over, today included. -1 when none can be told. */
export function nextDate(dates: unknown[], today = isoToTorontoLocal(new Date().toISOString()).slice(0, 10)): number {
  let best = -1, soonest = "";
  dates.forEach((d, i) => { const day = lastDayIn(d); if (day && day >= today && (!soonest || day < soonest)) { best = i; soonest = day; } });
  return best;
}
