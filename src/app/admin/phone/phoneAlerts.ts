// The admin's warnings on a phone: the same list, the same "hide for now", each with the address its button opens.
import { alertRoute, alertSignature, type AdminAlert } from "../adminAlerts";
import { hashForRoute } from "../adminRoute";
import { INVENTORY_APP_URL } from "../appSwitch";
import { at, orderAt } from "./phoneRoute";

const RANK: Record<string, number> = { danger: 0, warning: 1 };
export const shownAlerts = (alerts: AdminAlert[], hidden: string[]) =>
  alerts.filter((a) => !hidden.includes(alertSignature(a))).sort((a, b) => (RANK[a.tone] ?? 2) - (RANK[b.tone] ?? 2));

/** Warnings with a phone screen of their own: on a computer these share one long page. */
const OWN: Record<string, string> = { backup: "set-backups", "backup-outside": "set-backups", "shop-errors": "set-errors", connections: "set-links" };

/** Where an alert is put right, and the words for its button. No address: it only needs trying again. */
export function alertDoor(a: AdminAlert): { to: string; words: string } {
  if (OWN[a.id]) return { to: at(OWN[a.id]), words: "Show me" };
  const route = alertRoute(a);
  if (route) return { to: hashForRoute({ tab: route.tab, settingsTab: route.settingsTab, subTab: route.subTab }), words: "Show me" };
  switch (a.action) {
    case "order": return { to: orderAt(a.orderIds[0]), words: "Open the order" };
    case "orders": return a.orderIds.length === 1 ? { to: orderAt(a.orderIds[0]), words: "Open the order" } : { to: "#orders", words: "See the orders" };
    case "inventoryApp": return { to: `${INVENTORY_APP_URL}${a.appHash || "#todo"}`, words: "Open the inventory app" };
    case "inventory": return { to: "#inventory", words: "Show me" };
    case "retry": return { to: "", words: "Try again" };
    case "webhook": case "payments": return { to: "#settings/payments", words: "Open payments" };
    case "notifications": return { to: "#settings/notifications/deliveries", words: "See the emails" };
    default: return { to: "#settings/general", words: "Show me" };
  }
}
