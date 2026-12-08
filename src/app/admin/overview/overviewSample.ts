// Local development only: `/admin?debug=true&sample=overview` fills the Overview with made-up books, orders and visits,
// so its pages can be seen and screenshotted without signing in (the debug shell can't read private data). Dashboard
// loads this file only under `import.meta.env.DEV`; a production build never includes it, and nothing here writes.
import { adminApi } from "../api";
import { inventoryApi } from "../inventoryApi";
import { googleAnalyticsApi } from "../googleAnalytics";
import { shopDayKey, addDays } from "../../lib/shopDay";

const BOOKS: Array<[string, string, string, number, number]> = [
  // id, title, author, stock, price
  ["salt-road", "The Salt Road", "M. Okafor", 64, 24],
  ["winter-ledger", "Winter Ledger", "H. Lindqvist", 4, 31.5],
  ["paper-tigers", "Paper Tigers", "S. Mehta", 0, 22],
  ["night-ferry", "Night Ferry", "A. Duarte", 38, 26],
  ["the-hound", "The Hound", "Ian Willms", 21, 45],
  ["small-hours", "Small Hours", "R. Castell", 3, 19],
  ["glass-orchard", "Glass Orchard", "L. Byrne", 0, 28],
  ["field-notes", "Field Notes", "J. Achebe", 52, 18],
  ["low-tide", "Low Tide", "P. Moreau", 17, 23],
  ["red-index", "The Red Index", "K. Tanaka", 0, 35],
  ["quiet-press", "A Quiet Press", "E. Novak", 29, 21],
  ["kite-season", "Kite Season", "D. Ruiz", 12, 17],
  ["blue-hour", "Blue Hour", "N. Haddad", 44, 27],
  ["copper-lines", "Copper Lines", "T. Mbeki", 2, 25],
  ["open-call", "Open Call 2027", "Lyricalmyrical", 33, 15],
  ["after-image", "Afterimage", "C. Walsh", 26, 30],
];

/** A steady pseudo-random number from a seed, so every screenshot shows the same shop. */
const rand = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };

export function installOverviewSample() {
  const today = shopDayKey(Date.now());
  // Settings › General › Upkeep › Connections (and its alert): two stopped parts among working ones.
  const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  const check = (id: string, label: string, state: string, fix = "", detail = "", lastOkAt = ago(14)) => ({ id, label, state, fix, detail, lastOkAt, since: state === "problem" ? ago(190) : "" });
  (adminApi as any).getHealthStatus = async () => ({ checkedAt: ago(14), pingedAt: ago(14), checks: [
    check("stripe", "Stripe", "ok", "payments"),
    check("paypal", "PayPal", "problem", "payments", "PayPal refused the shop's sign-in: Client Authentication failed", ago(26 * 60)),
    check("shippo", "Shippo labels", "ok", "shipping"),
    check("email", "Email sending", "ok", "notifications"),
    check("backup", "Nightly backup", "ok", "backups", "", ago(11 * 60)),
    check("rates", "Exchange rates", "ok", "", "", ago(5 * 60)),
    check("jobs", "Scheduled jobs", "problem", "", "bag reminder emails failed: a database index it needs is missing"),
  ] });
  const books = BOOKS.map(([id, title, authorName, stockLevel, price]) => ({
    id, title, authorName, stockLevel, price, retailPrice: price, status: "published", trackInventory: true, photos: [],
  }));
  const orders: any[] = [];
  let n = 1000;
  for (let d = 59; d >= 0; d--) {
    const day = addDays(today, -d);
    const count = Math.floor(rand(d) * (d < 7 ? 4 : 3));
    for (let k = 0; k < count; k++) {
      const seed = d * 10 + k;
      const b = books[Math.floor(rand(seed + 3) * 9)];
      const q = 1 + Math.floor(rand(seed + 5) * 2);
      const subtotal = b.price * q, shipping = 6, tax = Math.round(subtotal * 0.13 * 100) / 100;
      n += 1;
      orders.push({
        id: `o${n}`, orderId: `#${n}`, createdAt: `${day}T${String(10 + k).padStart(2, "0")}:15:00-05:00`,
        paymentStatus: "paid", paymentMethod: rand(seed + 7) > 0.85 ? "e-Transfer" : "Stripe", status: d < 2 ? "processing" : "completed",
        fulfillmentStatus: d < 2 ? "unfulfilled" : "delivered",
        subtotal, shipping, tax, discount: rand(seed + 9) > 0.8 ? 3 : 0, total: subtotal + shipping + tax,
        items: [{ id: b.id, title: b.title, quantity: q, price: b.price }],
        customer: { name: ["Mara Ellison", "Jon Takeda", "Priya Nair", "Leo Brandt", "Ada Kim"][seed % 5], email: `reader${seed % 17}@example.com`, address: { city: "Toronto", country: "CA" } },
        referralSource: ["google", "direct", "instagram", "newsletter"][seed % 4],
      });
    }
  }
  const daily = (from: string, to: string) => {
    const rows: any[] = [];
    for (let k = from; k <= to; k = addDays(k, 1)) {
      const seed = Number(k.replace(/-/g, "")) % 997;
      const visits = 4 + Math.floor(rand(seed) * 12);
      const google = Math.round(visits * 0.55), direct = Math.round(visits * 0.3), instagram = Math.max(0, visits - google - direct - 1);
      rows.push({
        id: k, date: k, visits,
        sources: { google, direct, instagram, newsletter: visits - google - direct - instagram },
        funnel: { view: Math.round(visits * 0.6), add_to_cart: Math.round(visits * 0.22), checkout_start: Math.round(visits * 0.14), purchase: Math.round(visits * 0.03) },
      });
    }
    return rows;
  };
  const api = adminApi as any;
  api.getAllBooks = async () => books;
  api.getFulfillmentOrders = async () => orders;
  api.getRecentFulfillmentOrders = async () => orders.slice(-50);
  api.getRecentWindowOrders = async () => orders;
  api.getAllOrders = async () => orders;
  api.getDailyAnalyticsBetween = async (from: string, to: string) => daily(from, to);
  api.getFirstAnalyticsDay = async () => addDays(today, -400);
  api.getAdminBadgeCounts = async () => ({ pendingReviews: 1, unreadMessages: 2, openPrivacyRequests: 0 });
  api.getAudienceSnapshot = async () => ({ reviews: [], subscribers: [], pendingSubscribers: [], pendingReviews: 1, approvedReviews: { count: 12, average: 4.7 } });
  api.getSettings = async () => ({ storeName: "Lyricalmyrical Books", inventory: { lowStockThreshold: 5 } });
  api.getShippingProfiles = async () => [];
  api.getRecentEmailLog = async () => [];
  (inventoryApi as any).costs = async () => ({});
  (googleAnalyticsApi as any).report = async () => ({ connected: false, code: "no_property" });
  (googleAnalyticsApi as any).lastReset = async () => null;
}
