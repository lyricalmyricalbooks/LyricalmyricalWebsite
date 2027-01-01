// What the Discounts page and the phone's Discounts screens both do: a discount's link, and many one-use codes at once.
import { adminApi } from "./api";
import { discountShareLink } from "../features/site/sharedDiscount";
import { codesCsv } from "./discountCodes";
import { describeDiscount } from "./discountDescribe";
import { today } from "./discountState";

export const shareLinkFor = (code: string) => discountShareLink(code, window.location.origin, import.meta.env.BASE_URL);

/** Makes each code, then downloads a spreadsheet of the ones that worked. */
export async function saveDiscountBatch(data: any, codes: string[], books: any[]): Promise<{ created: string[]; failed: number; why?: unknown }> {
  const results = await Promise.allSettled(codes.map(code => adminApi.saveDiscount({ ...data, code })));
  const created = codes.filter((_, i) => results[i].status === "fulfilled");
  if (created.length) {
    try {
      const url = URL.createObjectURL(new Blob([codesCsv(created, describeDiscount(data, books))], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = `discount-codes-${today()}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* the codes are still in the list */ }
  }
  return { created, failed: codes.length - created.length, why: (results.find(r => r.status === "rejected") as PromiseRejectedResult | undefined)?.reason };
}
