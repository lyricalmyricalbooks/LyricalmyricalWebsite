import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { IconButton, SecondaryButton } from "./riso/components";
import { alertRoute, alertSignature, type AdminAlert, type AlertRoute } from "./adminAlerts";
import { INVENTORY_APP_URL, openInventoryApp } from "./appSwitch";
import { Glyph } from "./riso/bento";

const KEY = "admin-dismissed-alerts";
/** Hidden alerts are remembered in this browser (not just this tab), newest last, so closing one keeps it closed. */
const KEEP = 200;
export const readDismissed = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((s) => typeof s === "string") : [];
  } catch { return []; }
};

/** Hides one alert in this browser; returns the whole remembered list. */
export function rememberDismissed(a: AdminAlert, dismissed = readDismissed()): string[] {
  const next = [...dismissed.filter((s) => s !== alertSignature(a)), alertSignature(a)].slice(-KEEP);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

const RANK: Record<string, number> = { danger: 0, warning: 1 };
const GLYPH: Record<string, string> = { danger: "✕", warning: "⚠" };
const WORD: Record<string, string> = { danger: "Urgent", warning: "Needs you" };
const lower = (t: string) => (/^[A-Z][a-z]/.test(t) && !/^(Stripe|PayPal|Shippo|Google|Gmail|Resend)\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/** The one line: the first two warnings in their own words, then how many more there are. */
export function alertsLine(titles: string[]): string {
  if (titles.length < 2) return titles[0] || "";
  const [first, second] = titles, more = titles.length - 2;
  return more ? `${first}, ${lower(second)}, and ${more} more` : `${first}, and ${lower(second)}`;
}

const ACTION_LABEL: Record<string, string> = {
  retry: "Try again", inventory: "Open Inventory app", general: "Show me", connections: "Open Connections", notifications: "Open email deliveries",
  payments: "Open Payments", webhook: "Open webhook health", order: "Open order", inventoryApp: "Open the inventory app",
};

// The needs-you line above every admin page: one white pill that opens the full list under it. A single warning shows
// its own button in the pill. Dismissing hides a warning in this browser until a new order (or new change) joins it.
export function AdminAlerts({ alerts, quiet, onCount, onOpenOrder, onOpenOrders, onOpenWebhook, onOpenNotifications, onOpenGeneral, onOpenInventory, onOpenRoute, onRetry }: {
  alerts: AdminAlert[];
  onOpenOrder: (id: string) => void;
  onOpenOrders: () => void;
  onOpenWebhook: () => void;
  onOpenNotifications: () => void;
  onOpenGeneral?: () => void;
  onOpenInventory?: () => void;
  /** Opens the exact page and sub tab an alert names (`alertRoute`); without it the per-page callbacks above are used. */
  onOpenRoute?: (route: AlertRoute) => void;
  onRetry?: () => void;
  /** Draw only the list, with no pill of its own: the Overview's "Needs you" row says how many there are and opens it. */
  quiet?: { open: boolean };
  onCount?: (count: number) => void;
}) {
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);
  const [expanded, setExpanded] = useState(false);
  const visible = alerts
    .filter((a) => !dismissed.includes(alertSignature(a)))
    .map((a, i) => ({ a, i }))
    .sort((x, y) => (RANK[x.a.tone] ?? 2) - (RANK[y.a.tone] ?? 2) || x.i - y.i)
    .map(({ a }) => a);
  const count = visible.length;
  useEffect(() => { onCount?.(count); }, [count, onCount]);
  if (!count) return null;

  const dismiss = (a: AdminAlert) => setDismissed(rememberDismissed(a, dismissed));
  // The inventory app's own to-do: the app switch brings its tab forward (or the phone hands the link over).
  const openApp = (hash = "#todo") => {
    const url = `${INVENTORY_APP_URL}${hash}`;
    if (!openInventoryApp(window, url)) window.open(url, "_blank", "noopener");
  };
  const run = (a: AdminAlert) => {
    const route = onOpenRoute && alertRoute(a);
    if (route) onOpenRoute(route);
    else runAction(a);
  };
  const runAction = (a: AdminAlert) => (a.action === "inventoryApp" ? openApp(a.appHash) : a.action === "retry" ? onRetry?.() : a.action === "inventory" ? onOpenInventory?.()
    : a.action === "general" || a.action === "connections" ? onOpenGeneral?.() : a.action === "notifications" ? onOpenNotifications()
      : a.action === "webhook" || a.action === "payments" ? onOpenWebhook()
        : a.action === "order" ? onOpenOrder(a.orderIds[0]) : onOpenOrders());

  const open = quiet ? quiet.open : expanded;
  const urgent = visible.some((a) => a.tone === "danger");
  const single = visible.length === 1 ? visible[0] : null;
  if (quiet && !open) return null;

  return (
    <section aria-label={`Needs you (${visible.length})`} role="region" className="rp-alerts">
      {!quiet && (
        <div className="needs" role={urgent ? "alert" : "status"} data-tone={urgent ? "danger" : "warning"}>
          <span className="needs-dot" aria-hidden="true" />
          <strong className="needs-count">{single ? "1 thing needs you" : `${visible.length} things need you`}</strong>
          <span className="needs-text">{alertsLine(visible.map((a) => a.title))}</span>
          <button type="button" className="needs-btn" aria-expanded={open} onClick={() => setExpanded((v) => !v)}>{open ? "Close" : single ? "Look at it" : "See all"}</button>
        </div>
      )}
      {open && (
        <ul className="needs-list">
          {visible.map((a) => (
            <li key={a.id} className="rp-alert" data-tone={a.tone}>
              <span className="rp-alert-glyph" aria-hidden="true"><Glyph k={GLYPH[a.tone] || "●"} /></span>
              <div className="rp-alert-text">
                <span className="rp-alert-kicker">{WORD[a.tone] || "Reminder"}</span>
                <strong className="rp-alert-title">{a.title}</strong>
                <span className="rp-alert-detail">{a.detail}</span>
              </div>
              <div className="rp-alert-actions">
                <SecondaryButton size="sm" onClick={() => run(a)}>{ACTION_LABEL[a.action] || "Review orders"}</SecondaryButton>
                <IconButton label={`Hide “${a.title}” for now`} className="rp-alert-close" onClick={() => dismiss(a)}>
                  <X size={16} aria-hidden />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
