// GENERATED from src/shared/monthReport.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.monthReportBody = void 0;
exports.endedMonths = endedMonths;
// What Visitors › Download sends for a month's report (createStripeCheckoutSession `action: "monthReport"`), and the
// months it may ask for. The server makes the PDF (functions/weeklyPdf.js) and checks the month has ended.
const edge_1 = require("./edge");
exports.monthReportBody = (0, edge_1.object)({ month: (0, edge_1.string)({ pattern: /^\d{4}-(0[1-9]|1[0-2])$/, label: "a month" }) });
/** The last `count` whole months before `today` ("2027-01-04" → "2026-12", "2026-11", …), newest first. */
function endedMonths(today, count) {
    const [year, month] = today.split("-").map(Number);
    return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - 2 - i, 1)).toISOString().slice(0, 7));
}
