// The shop's emails as the admin edits them: which there are, how the saved words are read over the defaults, the send log
// and the retry queue. Settings › Email sender on a computer and the phone app both use it.
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { adminApi } from "./api";
import { DEFAULT_SETTINGS, TAB_META, type NotificationSettings, type TemplateKey } from "./emailDefaults";
import { ownSlipWords } from "./emailPreview";
import { SLIP_FIELDS, type SlipField, type TemplateFields } from "./emailTemplateChecks";
import { slipWords } from "./emailTheme";
import { emailFunction } from "./notificationApi";

export type EmailLogEntry = {
  id: string;
  at?: string;
  to?: string;
  subject?: string;
  /** "fallback" = Gmail missed and the backup sender (Resend) was tried; the next row has the outcome.
   *  "queued" = every sender refused it; the retry queue will try again. "cancelled" = the owner stopped it. */
  status?: "sent" | "failed" | "fallback" | "bounced" | "complained" | "queued" | "cancelled";
  error?: string;
  note?: string;
  keySource?: string;
  sandbox?: boolean;
  from?: string;
  attempt?: number;
  retryAt?: string | null;
  outboxId?: string;
};

/** One email in the server's retry queue (Settings › Notifications › Waiting to send). Never its HTML. */
export type QueuedEmail = {
  id: string;
  to: string;
  subject: string;
  kind: string;
  status: "pending" | "failed";
  attempts: number;
  nextAttemptAt: string | null;
  lastError: string;
  createdAt: string | null;
};

export const MAX_TRIES = 8;

export const GROUP_LABELS: Record<string, string> = { orders: "Orders", cart: "Cart", account: "Account", contact: "Contact form", giftCards: "Gift cards", bookshops: "Bookshops", launches: "Launches", other: "Other" };
export const TEMPLATE_IDS = Object.keys(DEFAULT_SETTINGS).filter((k) => k !== "brand" && k !== "new_order_admin" && k !== "shopAlerts") as TemplateKey[];
export const TABS = TEMPLATE_IDS.map((id) => ({ id, label: TAB_META[id]?.label || id.replace(/_/g, " "), group: TAB_META[id]?.group || "other" }));
export type AlertKey = "newOrder" | "shipped" | "dailyOrderDigest" | "weeklySummary";
export const ALERTS: Array<{ key: AlertKey; title: string; when: string; about: string }> = [
  { key: "newOrder", title: "New order", when: "Straight away", about: "A paid order, or one waiting for a manual payment. The subject always starts “[NEW ORDER]”, so filters keep working." },
  { key: "shipped", title: "Shipped copy", when: "Straight away", about: "A copy of each order you mark as shipped." },
  { key: "dailyOrderDigest", title: "Orders needing you", when: "Every day, 8am", about: "Late orders, stuck parcels, odd labels. Silent on quiet days." },
  { key: "weeklySummary", title: "Last week's summary", when: "Mondays, 8am", about: "Sales, visits and best sellers against the week before, with a PDF of the highlights." },
];
/** {{customer_name}} reads "Customer name" on its button. */
export const PLAIN_NAMES: Record<string, string> = { order_id: "Order number", ship_date: "Day it left", items_table: "List of books", book_titles: "Book titles", tracking_carrier: "Carrier", code: "Gift card code", item_title: "Book title", launch_date: "When it comes out" };
export const plainName = (name: string) => { const words = PLAIN_NAMES[name] || name.replace(/_url$/, " link").replace(/_/g, " "); return words[0].toUpperCase() + words.slice(1); };
export const isSending = (id: TemplateKey, data: NotificationSettings) => (id === "review_request" ? data[id]?.enabled === true : data[id]?.enabled !== false);
export const GROUP_IDS = [...Object.keys(GROUP_LABELS).filter((g) => TABS.some((t) => t.group === g)), "shopAlerts"];

export type LoadedEmails = { data: NotificationSettings; /** What is saved, as text: compare with it to know what changed. */ original: string; resendWasPublic: boolean; keyMoveFailed: boolean };
/** Every saved email over its defaults. Throws when the saved words can't be read, so defaults are never saved over them. */
export async function readEmailSettings(): Promise<LoadedEmails> {
  let keyMoveFailed = false;
  const docRef = doc(db, "settings", "notifications");
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    const dbData = snap.data() as any;
    // Merge dbData with default settings to prevent issues with missing fields
    // Every template (and anything else saved, e.g. shop alerts) merged over its defaults.
    const loaded: any = { ...dbData, brand: { ...DEFAULT_SETTINGS.brand, ...(dbData.brand || {}) } };
    for (const id of TEMPLATE_IDS) loaded[id] = { ...DEFAULT_SETTINGS[id], ...(dbData[id] || {}) };
    // An older saved new_order_admin.enabled carries over until shopAlerts is saved.
    loaded.shopAlerts = {
      ...(dbData.shopAlerts || {}),
      newOrder: dbData.shopAlerts?.newOrder ?? (dbData.new_order_admin?.enabled !== false),
      shipped: dbData.shopAlerts?.shipped !== false,
    };
    if (dbData.brand?.resendApiKey || dbData.resendApiKey) {
      // Older saves left the key in the public doc: move it to adminSecrets now.
      // Blank the on-screen copy only once the move succeeded: otherwise the next Save would erase the only copy.
      try {
        await adminApi.saveNotificationSettings({ ...dbData, brand: { ...(dbData.brand || {}), resendApiKey: dbData.brand?.resendApiKey || dbData.resendApiKey } });
        loaded.brand.resendApiKey = "";
        await adminApi.markKeysMigrated("resend").catch(err => console.warn("Could not mark the Resend key as moved:", err));
      } catch (err) {
        console.warn("Could not move Resend key:", err);
        loaded.brand.resendApiKey = dbData.brand?.resendApiKey || dbData.resendApiKey;
        keyMoveFailed = true;
      }
    }
    const flags = await adminApi.getPrivateKeyFlags();
    loaded.brand.resendApiKeyStored = flags.resend;
    return { data: loaded, original: JSON.stringify(loaded), resendWasPublic: !!flags.resendMigrated, keyMoveFailed };
  }
  // Nothing saved yet: the defaults, with the shop's own logo when there is one.
  const fresh: NotificationSettings = { ...DEFAULT_SETTINGS, brand: { ...DEFAULT_SETTINGS.brand } };
  try {
    const general = await getDoc(doc(db, "settings", "website"));
    if (general.exists()) fresh.brand.logoUrl = general.data().general?.logoUrl || "";
  } catch (err) {
    console.warn("Could not load logo default:", err);
  }
  return { data: fresh, original: JSON.stringify(DEFAULT_SETTINGS), resendWasPublic: false, keyMoveFailed };
}

/** The words an email really sends: in the Order slip look the older default words are swapped for its own. */
export const ownWordsOf = (id: TemplateKey, data: NotificationSettings): Partial<Record<SlipField, string>> | null => (data.brand?.emailStyle === "slip" ? ownSlipWords(id) : null);
export const sentTemplate = (id: TemplateKey, data: NotificationSettings): TemplateFields =>
  (ownWordsOf(id, data) ? { ...(data[id] || DEFAULT_SETTINGS[id]), ...slipWords(id, data[id]) } : data[id] || DEFAULT_SETTINGS[id]);
export const defaultTemplate = (id: TemplateKey, data: NotificationSettings): TemplateFields => {
  const own = ownWordsOf(id, data);
  return own ? { ...DEFAULT_SETTINGS[id], ...own } : DEFAULT_SETTINGS[id];
};
export const isDefaultTemplate = (id: TemplateKey, data: NotificationSettings): boolean => {
  const now = sentTemplate(id, data), was = defaultTemplate(id, data);
  return (["subject", "body", "buttonText", "signoff", "headline", ...(ownWordsOf(id, data) ? Object.keys(SLIP_FIELDS) as SlipField[] : [])] as const).every((k) => (now[k] || "") === (was[k] || ""));
};

/** Sends these words, saved or not, with sample details. */
export async function sendTestEmail(id: TemplateKey, template: TemplateFields, brand: NotificationSettings["brand"] | undefined, to: string) {
  const { subject, body, buttonText, signoff, headline } = template;
  const extra = Object.fromEntries((Object.keys(SLIP_FIELDS) as SlipField[]).filter((k) => template[k]).map((k) => [k, template[k]]));
  const { logoUrl, brandColor, emailTheme, emailStyle } = brand || ({} as NotificationSettings["brand"]);
  await emailFunction({ templateId: id, email: to.trim(), template: { subject, body, buttonText, signoff, headline, ...extra }, brand: { logoUrl, brandColor, emailTheme, emailStyle } });
}

/** The newest emails that went out, or didn't. */
export async function readEmailLog(count: number): Promise<EmailLogEntry[]> {
  const snap = await getDocs(query(collection(db, "emailLog"), orderBy("at", "desc"), limit(count)));
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
}
export async function readEmailQueue(): Promise<QueuedEmail[]> {
  const data = await emailFunction({ action: "emailQueue" });
  return Array.isArray(data.entries) ? data.entries : [];
}
