import { describe, expect, it } from "vitest";
import { lastDayIn, nextDate } from "./partDates";

describe("lastDayIn", () => {
  it.each([
    ["February 28, 2027", "2027-02-28"], ["28 February 2027", "2027-02-28"], ["February 28th, 2027 at 11:59 pm", "2027-02-28"], ["Feb. 3, 2027, 7 pm", "2027-02-03"],
    ["March 3 to 5, 2027", "2027-03-05"], ["3–5 March 2027", "2027-03-05"], ["June 30 to July 2, 2027", "2027-07-02"], ["30 June to 2 July 2027", "2027-07-02"],
    ["May / June 2027", "2027-06-30"], ["May/June 2027", "2027-06-30"], ["February 2028", "2028-02-29"], ["December 2026 / January 2027", "2027-01-31"],
    ["June 30 to July 2027", "2027-07-31"], ["2027", "2027-12-31"], ["2027-02-28", "2027-02-28"], ["2027-03-03 to 2027-03-05", "2027-03-05"], ["2027-03-03 to March 5, 2027", "2027-03-05"],
    ["February 28, 2027, 7 to 9 pm", "2027-02-28"], ["March 20, 2027, 7–9 pm", "2027-03-20"], ["12 March 2027, 10 to 6", "2027-03-12"], ["March 20, 2027 (booth 12)", "2027-03-20"],
    ["10 May 2027, 24 pages", "2027-05-10"], ["December 30, 2026 to January 2", "2027-01-02"], ["March 5, 2027 to April 3", "2027-04-03"], ["March 3, 10, 17, 2027", "2027-03-17"],
    ["02/03/2027", null], ["28.02.2027", null], ["2027-3-5", null], ["28 février 2027", null], ["Spring 2027", null], ["2026–2027", "2027-12-31"],
    ["February 28", null], ["the early 2000s", null], ["", null], [undefined, null],
  ])("%s", (words, day) => expect(lastDayIn(words)).toBe(day));
});

describe("nextDate", () => {
  const dates = ["June / July 2027", "February 28, 2027", "May / June 2027", "1999"];
  it("is the soonest that isn't over, whatever their order, and today still counts", () => {
    expect(nextDate(dates, "2027-01-02")).toBe(1);
    expect(nextDate(dates, "2027-02-28")).toBe(1);
    expect(nextDate(dates, "2027-03-01")).toBe(2);
  });
  it("picks none once all are over, or when no year is written", () => {
    expect(nextDate(dates, "2027-08-01")).toBe(-1);
    expect(nextDate(["February 28"], "2027-01-02")).toBe(-1);
  });
});
