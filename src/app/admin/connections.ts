// Settings › General › Upkeep › Connections: how to show the hourly health watch (functions/healthWatch.js,
// admin-read systemStatus/health). Pure, tested. The server decides what is wrong; this only words and routes it.
import type { AdminAlert, AlertRoute } from "./adminAlerts";
import { slugForSubTab, subTabPage } from "./adminRoute";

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
  visitors: { tab: "settings", settingsTab: "general", subTab: "gs-visitors", label: "Open Visitors" },
  assistant: { tab: "assistant", subTab: "as-settings", label: "Open the Assistant" },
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

const problemsOf = (record: HealthRecord) => (record?.checks || []).filter((c) => c.state === "problem");
const fresh = (record: HealthRecord, now: number) => !!record?.checkedAt && now - Date.parse(record.checkedAt) <= 3 * HOUR;
/** The admin's local day: a hidden alert stays hidden for the rest of today, then comes back while the problem lasts. */
const dayOf = (now: number) => new Date(now).toDateString();

/**
 * The admin-wide alert, in place of the old alert email (owner's call, 8 December 2026): problems no other alert
 * already shows (backup and email have their own), or the hourly watch itself having stopped. Hiding it lasts a day.
 */
export function connectionsAlert(record: HealthRecord, now = Date.now()): AdminAlert | null {
  if (!record?.checkedAt) return null;
  if (!fresh(record, now)) {
    return {
      id: "connections", tone: "warning", orderIds: [], action: "connections",
      key: `stale:${record.checkedAt}|${dayOf(now)}`,
      title: "The hourly shop check has stopped",
      detail: `It last ran ${ago(record.checkedAt, now)}, so a problem may not show here. Check now to run it.`,
    };
  }
  const own = new Set(["backup", "email"]);
  const problems = problemsOf(record).filter((c) => !own.has(c.id));
  if (!problems.length) return null;
  return {
    id: "connections", tone: "danger", orderIds: [], action: "connections",
    key: `${problems.map((c) => `${c.id}:${c.since || ""}`).join(",")}|${dayOf(now)}`,
    title: problems.length === 1 ? `${problems[0].label} stopped working` : `${problems.length} things stopped working`,
    detail: problems.length === 1 ? problems[0].detail || "" : problems.map((c) => c.label).join(", "),
  };
}

/** The Overview's "Needs you" line for the shop's own health: every problem, backup and email included. */
export function healthNeed(record: HealthRecord, now = Date.now()): string | null {
  if (!fresh(record, now)) return null;
  const problems = problemsOf(record);
  if (!problems.length) return null;
  return problems.length === 1 ? `${problems[0].label} stopped working` : `${problems.length} things stopped working`;
}

/** The admin address (`#settings/general/tools`) of a route; the admin's hash listener opens it. */
export function routeHash(r: AlertRoute): string {
  const slug = slugForSubTab(subTabPage(r), r.subTab);
  return `#${[r.tab, r.settingsTab, slug].filter(Boolean).join("/")}`;
}

/** Settings › General › Upkeep, where the Connections card lives. */
export const CONNECTIONS_HASH = routeHash({ tab: "settings", settingsTab: "general", subTab: "gs-tools" });
