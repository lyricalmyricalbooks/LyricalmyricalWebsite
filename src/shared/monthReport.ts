// What Visitors › Download sends for a month's report (createStripeCheckoutSession `action: "monthReport"`), and the
// months it may ask for. The server makes the PDF (functions/weeklyPdf.js) and checks the month has ended.
import { object, string, type Infer } from "./edge";

export const monthReportBody = object({ month: string({ pattern: /^\d{4}-(0[1-9]|1[0-2])$/, label: "a month" }) });
export type MonthReportBody = Infer<typeof monthReportBody>;

/** The last `count` whole months before `today` ("2027-01-04" → "2026-12", "2026-11", …), newest first. */
export function endedMonths(today: string, count: number): string[] {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - 2 - i, 1)).toISOString().slice(0, 7));
}
