// The dates of a "Dates on a line" part are the owner's own words ("May / June 2027"). This reads the last day such words cover, so the
// part can pick out what comes next by itself. Words without a year are left alone: a guess could mark the wrong date. Pure.
import { isoToTorontoLocal } from "./shopTime";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?/gi;
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const monthEnd = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

const TIME = String.raw`\d{1,2}(?::\d\d)?`, TO = String.raw`\s*(?:-|–|—|to|until|till)\s*`, AM = String.raw`\s*[ap]\.?m\b\.?`;
/** Clock times: "11:59", "7 pm", and "7 to 9 pm", where only the last one says so. */
const CLOCK = new RegExp(String.raw`\b(?:${TIME}(?:${AM})?${TO})?${TIME}${AM}|\b\d{1,2}:\d\d\b`, "gi");
const YEAR = /\b(?:19|20)\d\d\b/g;

/** "March 3 to 5, 2027" → "2027-03-05", "May / June 2027" → "2027-06-30", "2027" → "2027-12-31"; null when no year is written, or the
 *  rest can't be told ("02/03/2027", "Spring 2027"). */
export function lastDayIn(words: unknown): string | null {
  const text = String(words ?? "");
  const plain = [...text.matchAll(/\b((?:19|20)\d\d)-(\d\d)-(\d\d)\b/g)].pop();
  if (plain && text.slice(plain.index).search(MONTH) < 0 && +plain[2] >= 1 && +plain[2] <= 12) return iso(+plain[1], +plain[2], Math.min(Math.max(1, +plain[3]), monthEnd(+plain[1], +plain[2])));
  const rest = text.replace(CLOCK, " ").replace(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, "$1");
  const years = [...rest.matchAll(YEAR)], months = [...rest.matchAll(MONTH)], last = months.pop();
  if (!years.length) return null;
  if (!last) return /[\p{L}\d]/u.test(rest.replace(YEAR, " ")) ? null : iso(Number(years.pop()![0]), 12, 31);
  const numberOf = (m: RegExpMatchArray) => MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
  const month = numberOf(last), at = last.index!, follow = rest.slice(at + last[0].length), lead = rest.slice(0, at);
  // The year after the month is its own. One written only before it ("December 30, 2026 to January 2") may have turned since.
  const own = years.find(y => y.index! > at), earlier = months.pop(), written = years.filter(y => y.index! < at).pop();
  const year = own ? Number(own[0]) : Number(written![0]) + (earlier && earlier.index! < written!.index! && numberOf(earlier) > month ? 1 : 0);
  // The day stands right beside the month; any other number (a booth, opening hours) is something else.
  const after = follow.match(/^\s*(\d{1,2})\b(?:\s*(?:-|–|—|\/|,|&|and|to|until)\s*(\d{1,2})\b)*/i), before = lead.match(/\b(\d{1,2})\s*(?:of\s+)?$/)?.[1];
  const day = Number(after ? after[2] ?? after[1] : before), end = monthEnd(year, month);
  return iso(year, month, day >= 1 && day <= end ? day : end);
}

/** Which of these dates comes next: the soonest that isn't over, today included. -1 when none can be told. */
export function nextDate(dates: unknown[], today = isoToTorontoLocal(new Date().toISOString()).slice(0, 10)): number {
  let best = -1, soonest = "";
  dates.forEach((d, i) => { const day = lastDayIn(d); if (day && day >= today && (!soonest || day < soonest)) { best = i; soonest = day; } });
  return best;
}
