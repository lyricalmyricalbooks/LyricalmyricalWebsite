// Changing a shipping profile (pure): new zones and rates, how each is cleaned before it is kept, and what still stops a
// checkout. Settings › Shipping on a computer and the phone app both use it, so a price is saved the same way from each.
import { toCountryCodes } from "./shippingCountries";
import { summarizeShipping, type ShippingIssue } from "./shippingHealth";

/** Same cap as functions/liveRateExtra.js MAX_LIVE_RATE_EXTRA. */
export const MAX_LIVE_RATE_EXTRA = 50;
export const newShippingId = () => (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
const copyOf = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export const numOrNull = (v: any) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v)));
export function normalizeRate(r: any) {
  const type = r.type || "flat";
  return {
    ...r,
    name: String(r.name || "").trim(),
    type,
    enabled: r.enabled !== false,
    base: type === "free" || type === "pickup" ? 0 : Math.max(0, Number(r.base) || 0),
    additional: type === "flat" ? Math.max(0, Number(r.additional) || 0) : 0,
    perKg: type === "weight" ? Math.max(0, Number(r.perKg) || 0) : 0,
    percent: type === "percent" ? Math.max(0, Number(r.percent) || 0) : 0,
    handlingFee: numOrNull(r.handlingFee) ?? 0,
    freeOver: numOrNull(r.freeOver),
    minPrice: numOrNull(r.minPrice),
    maxPrice: numOrNull(r.maxPrice),
    minWeight: numOrNull(r.minWeight),
    maxWeight: numOrNull(r.maxWeight),
    minItems: numOrNull(r.minItems),
    maxItems: numOrNull(r.maxItems),
    note: String(r.note || "").trim(),
  };
}

export const newZone = () => ({ id: newShippingId(), name: "", countries: [] as string[], rates: [] as any[] });
export const newRate = () => ({ id: newShippingId(), name: "Standard Shipping", base: 15, additional: 5, deliveryDays: "", type: "flat", enabled: true, minPrice: null, maxPrice: null });

/** Older zones may be defined only by their region text (e.g. "Canada"): still valid. */
export const zoneHasPlaces = (zone: any) => zone.restOfWorld === true || (zone.countries || []).length > 0 || (zone.continents || []).length > 0 || !!String(zone.region || "").trim();
/** Checkout matches zones by ISO code: codes are kept, never display names. */
export const cleanZone = (zone: any) => ({
  ...zone,
  countries: zone.restOfWorld ? [] : toCountryCodes(zone.countries),
  continents: zone.restOfWorld ? [] : (zone.continents || []),
});

const put = (list: any[], item: any) => { const at = list.findIndex((x) => x.id === item.id); return at > -1 ? list.map((x, i) => (i === at ? item : x)) : [...list, item]; };
const inZone = (profile: any, zoneId: string, change: (rates: any[]) => any[]) => ({ ...profile, zones: (profile.zones || []).map((z: any) => (z.id === zoneId ? { ...z, rates: change(z.rates || []) } : z)) });
export const withZone = (profile: any, zone: any) => ({ ...profile, zones: put(profile.zones || [], cleanZone(zone)) });
export const withoutZone = (profile: any, zoneId: string) => ({ ...profile, zones: (profile.zones || []).filter((z: any) => z.id !== zoneId) });
/** A zone's rates under new ids; its countries are left out, since two zones can't share one. */
export const withZoneCopy = (profile: any, zone: any) => ({
  ...profile,
  zones: [...(profile.zones || []), {
    ...copyOf(zone), id: newShippingId(), name: `${zone.name} (copy)`, countries: [], continents: [], restOfWorld: false,
    rates: (zone.rates || []).map((r: any) => ({ ...copyOf(r), id: newShippingId() })),
  }],
});
export const withRate = (profile: any, zoneId: string, rate: any) => inZone(profile, zoneId, (rates) => put(rates, normalizeRate(rate)));
export const withoutRate = (profile: any, zoneId: string, rateId: string) => inZone(profile, zoneId, (rates) => rates.filter((r) => r.id !== rateId));
export const withRateCopy = (profile: any, zoneId: string, rate: any) => inZone(profile, zoneId, (rates) => [...rates, { ...copyOf(rate), id: newShippingId(), name: `${rate.name} (copy)` }]);

/** What would stop some customers checking out if this profile were saved as it is. */
export const blockingIssues = (profile: any, profiles: any[], books: any[]): ShippingIssue[] =>
  summarizeShipping(profiles.map((p) => (p.id === profile.id ? profile : p)), books).issues.filter((i) => i.profileId === profile.id && i.severity === "blocking");
