// The tax report: this year so far, day by day (the Overview's sales report, paid real orders only). The Taxes page's
// "Download tax report" and the phone app both use it.
import { shopDayKey } from "../lib/shopDay";
import { getOrdersCached } from "./ordersCache";
import { isRealPaidOrder } from "./overview/overviewInsights";
import { salesReportCsv } from "./overview/salesReport";
import { download } from "./exportLists";

export async function downloadTaxReport() {
  const end = shopDayKey(Date.now()), start = `${end.slice(0, 4)}-01-01`;
  const csv = salesReportCsv((await getOrdersCached({ scope: "all" })).filter(isRealPaidOrder), start, end);
  download(`tax-report-${start}-to-${end}.csv`, csv, "text/csv;charset=utf-8");
}
