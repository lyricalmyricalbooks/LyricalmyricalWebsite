// A month's report as a PDF (Visitors › Download), made by the server from every paid order (functions/index.js
// handleMonthReport). Admin only; nothing is saved.
import type { MonthReportBody } from "../../shared/monthReport";
import { functionFetch } from "../lib/functionsBase";
import { auth } from "../../lib/firebase";

export async function fetchMonthReport(month: string): Promise<Blob> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "monthReport", ...({ month } satisfies MonthReportBody) }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "The report couldn't be made just now. Try again in a minute.");
  }
  return response.blob();
}
