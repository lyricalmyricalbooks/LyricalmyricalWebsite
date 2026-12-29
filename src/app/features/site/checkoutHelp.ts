// Small helps while a shopper fills in checkout: a likely fix for a mistyped email address, a tidy postal code, and
// the typed details kept for this browser tab. Pure or storage-only, so it is testable without the page.
import { countryCodeOf } from "./checkoutDetails";

const MAIL_DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.ca", "icloud.com", "live.com", "hotmail.ca", "rogers.com", "bell.net", "sympatico.ca", "protonmail.com"];
// Real providers one letter away from a popular one: never "corrected".
const REAL_DOMAINS = new Set([...MAIL_DOMAINS, "mail.com", "email.com", "ymail.com", "gmx.com", "live.ca", "outlook.ca", "me.com", "mac.com", "proton.me", "yahoo.co", "hotmail.co", "yahoo.co.uk", "hotmail.co.uk"]);

/** True when one letter was added, dropped or changed, or two neighbours were swapped. */
function oneSlip(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** The address the shopper probably meant ("ana@gmial.com" → "ana@gmail.com"), or "" when it looks fine. Only ever offered. */
export function emailSuggestion(email: string): string {
  const at = String(email || "").trim().match(/^([^\s@]+)@([^\s@]+)$/);
  if (!at) return "";
  const domain = at[2].toLowerCase();
  if (REAL_DOMAINS.has(domain)) return "";
  const near = MAIL_DOMAINS.find(known => oneSlip(domain, known))
    // ".con" and friends are not real endings, whatever comes before them.
    || (/\.(con|cmo|ocm|comm)$/.test(domain) ? domain.replace(/\.[a-z]+$/, ".com") : "");
  return near ? `${at[1]}@${near}` : "";
}

/** "m5h2n2" → "M5H 2N2" once a Canadian code is complete; anything else stays exactly as typed. */
export function tidyPostal(country: string, value: string): string {
  if (countryCodeOf(country) !== "CA") return value;
  const code = value.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(code) ? `${code.slice(0, 3)} ${code.slice(3)}` : value;
}

const DRAFT_KEY = "fm_checkout_details";
type Store = { get: (key: string) => string | null; set: (key: string, value: string) => void; remove: (key: string) => void };
type Draft = { name: string; email: string; phone: string; address: Record<string, string>; billingAddress: Record<string, string> };
type Destination = { country: string; postalCode: string } | null;

/**
 * Puts back what the shopper typed earlier in this tab (going back to the bag, a reload), over the starting values.
 * A destination picked in the bag since then wins: the old street belongs to another place.
 */
export function restoreDetails<T extends Draft>(start: T, destination: Destination, store: Store): T {
  let saved: any;
  try { saved = JSON.parse(store.get(DRAFT_KEY) || "null"); } catch { return start; }
  if (!saved || typeof saved !== "object") return start;
  const fill = <V extends Record<string, any>>(base: V, from: any): V =>
    Object.fromEntries(Object.keys(base).map(key => [key, typeof base[key] === "string" && typeof from?.[key] === "string" && from[key] ? from[key] : base[key]])) as V;
  const sameDestination = JSON.stringify(saved.destination ?? null) === JSON.stringify(destination);
  return { ...fill(start, saved), address: sameDestination ? fill(start.address, saved.address) : start.address, billingAddress: fill(start.billingAddress, saved.billingAddress) };
}

/** Kept for this tab only, and forgotten once the bag is empty (the order went through). Card details are never here. */
export function keepDetails(details: Draft, destination: Destination, hasBag: boolean, store: Store): void {
  if (hasBag) store.set(DRAFT_KEY, JSON.stringify({ ...details, destination }));
  else store.remove(DRAFT_KEY);
}
