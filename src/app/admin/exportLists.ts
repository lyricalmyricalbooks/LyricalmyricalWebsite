// The lists the owner can take away as a file: every book, everyone who ordered, every real order. Settings › General ›
// Backups & export on a computer and the phone app both use it. `null` when there is nothing to put in it.
import { adminApi } from "./api";
import { shopDayKey } from "../lib/shopDay";
import { catalogToCsv } from "./bulkPricing";
import { buildCustomers, customersToCsv } from "./customerInsights";
import { exportOrdersCsv } from "./orderCsv";

export type ExportFile = [name: string, text: string, type: string];
export type ExportKind = "books-csv" | "books-json" | "customers" | "orders";
const CSV = "text/csv;charset=utf-8";

export function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
export async function exportList(kind: ExportKind): Promise<ExportFile | null> {
  const today = shopDayKey(Date.now());
  if (kind === "books-csv" || kind === "books-json") {
    const books = await adminApi.getAllBooks();
    if (!books.length) return null;
    return kind === "books-csv" ? [`catalog-${today}.csv`, catalogToCsv(books), CSV] : [`catalog-${today}.json`, JSON.stringify(books.map(({ _lastDoc, ...b }: any) => b), null, 2), "application/json"];
  }
  const orders = (await adminApi.getAllOrders()).filter((o: any) => o.isTest !== true);
  if (kind === "orders") return orders.length ? [`orders-${today}.csv`, exportOrdersCsv(orders, { paidOnly: false }), CSV] : null;
  const rows = buildCustomers(orders);
  return rows.length ? [`customers-${today}.csv`, customersToCsv(rows), CSV] : null;
}
