// A customer's own data: the file they asked for, and what deleting it does, in words. Settings › General › Privacy requests
// on a computer and the phone app both use it.
import { adminApi } from "./api";

/** What happens to the person's published review text when their data is deleted. Their name always goes. */
export type ReviewAction = "anonymize" | "unpublish" | "remove-text";

/** The whole file, downloaded. The owner sends it to the customer from their own email. */
export async function downloadPersonalData(address: string, requestId?: string) {
  const data = await adminApi.privacyAction("privacyExport", address, requestId);
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = `personal-data-${address.replace(/[^a-z0-9]+/gi, "-")}.json`; a.click();
  URL.revokeObjectURL(url);
}
export const eraseWords = (reviewAction: ReviewAction) =>
  `This deletes their newsletter signup, back-in-stock alerts, saved carts, contact messages, email delivery log, review email, your note and tags about them, and customer account, and removes their name from reviews${reviewAction === "unpublish" ? " (and unpublishes the reviews)" : reviewAction === "remove-text" ? " (and blanks the review title and text)" : " (the review text stays as it is)"}. Gift cards they bought or received lose their names, emails and messages but keep their balance. Orders that were never paid lose the customer's details; paid orders are kept as tax records with private notes blanked. This can't be undone.`;
export function erasedWords(result: any): string {
  const kept = result.keptOrders?.length || 0, cleared = result.redactedUnpaidOrders?.length || 0;
  return `Deleted. ${kept ? `${kept} paid order${kept === 1 ? "" : "s"} kept for tax records.` : "No paid orders on file."}${cleared ? ` ${cleared} unpaid order${cleared === 1 ? "" : "s"} cleared of customer details.` : ""}${result.incompleteScan?.length ? ` Some old records may remain in: ${result.incompleteScan.join(", ")}; run it again.` : ""}`;
}
