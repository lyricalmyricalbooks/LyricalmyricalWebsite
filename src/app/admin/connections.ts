// Settings › General › Upkeep › Connections: how to show the hourly health watch (functions/healthWatch.js,
// admin-read systemStatus/health). Pure, tested. The server decides what is wrong; this only words and routes it.
import type { AdminAlert, AlertRoute } from "./adminAlerts";

export type HealthCheck = {
  id: string; label: string; state: "ok" | "problem" | "off"; detail?: string;
  since?: string; lastOkAt?: string; fix?: string;
};
export type HealthRecord = { checkedAt?: string; pingedAt?: string; checks?: HealthCheck[] } | null;

const HOUR = 60 * 60 * 1000;

/** Where each check's Fix button goes: the page (and sub tab) holding its settings. */
export const FIX_ROUTES: Record<string, AlertRoute & { label: string }> = {
  payments: { tab: "settings", settingsTab: "payments", subTab: "pay-methods", label: "Open Payments" },
  shipping: { tab: "settings", settingsTab: "shipping", subTab: "carrier", label: "Open Shipping" },
  notifications: { tab: "settings", settingsTab: "notifications", subTab: "email-deliveries", label: "Open Email" },
  backups: { tab: "settings", settingsTab: "general", subTab: "gs-tools", label: "Open Backups" },
};

/** "just now", "12 min ago", "3 h ago", "2 days ago", or "never". */
export function ago(iso: string | undefined, now = Date.now()): string {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "never";
  const d = Math.max(0, now - t);
  if (d < 2 * 60 * 1000) return "just now";
  if (d < HOUR) return `${Math.round(d / 60000)} min ago`;
  if (d < 48 * HOUR) return `${Math.round(d / HOUR)} h ago`;
  return `${Math.round(d / (24 * HOUR))} days ago`;
}

/** The card's headline: the watch itself may have stopped (no check in 3 hours), or how many need you. */
export function healthSummary(record: HealthRecord, now = Date.now()): { tone: "success" | "warning" | "danger" | "neutral"; label: string } {
  if (!record || !record.checkedAt) return { tone: "neutral", label: "Not checked yet" };
  if (now - Date.parse(record.checkedAt) > 3 * HOUR) return { tone: "warning", label: `Last checked ${ago(record.checkedAt, now)}` };
  const problems = (record.checks || []).filter((c) => c.state === "problem").length;
  if (problems) return { tone: "danger", label: `${problems} need${problems === 1 ? "s" : ""} you` };
  return { tone: "success", label: "All working" };
}

export function checkBadge(c: HealthCheck): { tone: "success" | "danger" | "neutral"; label: string } {
  return c.state === "problem" ? { tone: "danger", label: "Stopped" } : c.state === "off" ? { tone: "neutral", label: "Not set up" } : { tone: "success", label: "Working" };
}

/** The admin-wide alert for problems no other alert already shows (backup and email have their own). */
export function connectionsAlert(record: HealthRecord, now = Date.now()): AdminAlert | null {
  if (!record?.checkedAt || now - Date.parse(record.checkedAt) > 3 * HOUR) return null;
  const own = new Set(["backup", "email"]);
  const problems = (record.checks || []).filter((c) => c.state === "problem" && !own.has(c.id));
  if (!problems.length) return null;
  const names = problems.map((c) => c.label);
  return {
    id: "connections", tone: "danger", orderIds: [], action: "connections",
    key: problems.map((c) => `${c.id}:${c.since || ""}`).join(","),
    title: problems.length === 1 ? `${names[0]} stopped working` : `${problems.length} connections stopped working`,
    detail: problems.length === 1 ? problems[0].detail || "" : names.join(", "),
  };
}
