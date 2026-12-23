import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import type { BackupDay } from "./backupStatus";
import type { ParsedBackup } from "./backupRestore";

// Server calls for Backups & export (BackupsExportCard.tsx) and the Assistant's backup buttons (assistant/pressesUpkeep.ts):
// createStripeCheckoutSession, admin only. "backupNow" runs the same backup as the
// nightly job; "backups" lists, downloads, or restores backups.
async function callServer<T>(body: Record<string, unknown>, fallback: string): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || fallback);
  return result as T;
}

export async function fetchBackupText(day: string): Promise<string> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("You must be signed in as admin.");
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "backups", op: "download", day }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error || "Couldn't download the backup. Try again in a minute.");
  }
  return response.text();
}

export const backupNow = () => callServer<{ ok: boolean; error?: string }>({ action: "backupNow" }, "The backup didn't finish. Try again in a minute.");
export const listBackups = () => callServer<{ backups: BackupDay[] }>({ action: "backups", op: "list" }, "Couldn't read the backups. Try again in a minute.");
export const restoreStart = () => callServer<{ ok: boolean; safetyBackupDay: string; documents: number }>({ action: "backups", op: "restoreStart" }, "Could not save a safety backup before restoring.");
export const restoreBatch = (rows: ParsedBackup["documents"]) => callServer<{ ok: boolean; written: number }>({ action: "backups", op: "restoreBatch", rows }, "Couldn't write a batch of restored documents.");
export const restoreFinish = (restoredOrders: boolean) => callServer<{ ok: boolean }>({ action: "backups", op: "restoreFinish", restoredOrders }, "Couldn't finish the restore.");
