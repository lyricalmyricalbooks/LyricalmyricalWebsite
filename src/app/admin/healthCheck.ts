// Asks the shop's server to check every connection now (Settings › General › Upkeep › Connections, the phone app, and the
// Assistant's "check again").
import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import type { HealthRecord } from "./connections";

export async function checkNow(): Promise<HealthRecord> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "healthCheck" }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The check didn't finish. Try again in a minute.");
  return result.health || null;
}
