import { findCountry } from "../features/site/shippingZones";
import { rateIssues } from "../../shared/shippingRates";
export { RATE_TYPES, describeRateConditions, describeRatePrice, rateIssues } from "../../shared/shippingRates";

export type ShippingIssue = {
  id: string;
  label: string;
  detail: string;
  profileId?: string;
  severity?: "blocking" | "warning";
};

export type ShippingSummary = {
  profileCount: number;
  zoneCount: number;
  rateCount: number;
  coveredCountryCount: number;
  assignedProductCount: number;
  issues: ShippingIssue[];
  /** Optional suggestions that never block checkout (e.g. no carrier transit time). */
  hints: ShippingIssue[];
};

/** Admin-only configuration summary. Checkout still resolves and validates rates server-side. */
export function summarizeShipping(profiles: any[] = [], books: any[] = []): ShippingSummary {
  const countries = new Set<string>();
  const issues: ShippingIssue[] = [];
  const hints: ShippingIssue[] = [];
  let zoneCount = 0;
  let rateCount = 0;

  if (profiles.length === 0) {
    issues.push({
      id: "no-profiles",
      label: "No shipping profile exists",
      detail: "Create a profile with at least one destination and rate before accepting physical orders.",
      severity: "blocking",
    });
  }

  for (const profile of profiles) {
    const zones = Array.isArray(profile?.zones) ? profile.zones : [];
    const claimedCountries = new Set<string>();
    zoneCount += zones.length;
    if (zones.length === 0) {
      issues.push({
        id: `profile:${profile.id}:zones`,
        label: `${profile.name || "Untitled profile"} has no zones`,
        detail: "Books on this profile can't be shipped anywhere — checkout offers no shipping for them. Add a zone with a rate.",
        profileId: profile.id,
        severity: "blocking",
      });
      continue;
    }

    for (const zone of zones) {
      const rawCountries: string[] = Array.isArray(zone?.countries) ? zone.countries : [];
      const continents: string[] = Array.isArray(zone?.continents) ? zone.continents : [];
      const catchAll = zone?.restOfWorld === true || /^(international|everywhere else|rest of world|worldwide|global|anywhere)$/i.test(String(zone?.region || "").trim());
      // Compare by resolved ISO code — that is what checkout matches on (names and codes both resolve).
      const unknown = rawCountries.filter((entry) => !findCountry(entry));
      const zoneCountries = Array.from(new Set(rawCountries.map((entry) => findCountry(entry)?.code).filter(Boolean) as string[]));
      if (zoneCountries.length === 0 && continents.length === 0 && !catchAll && !String(zone?.region || "").trim()) {
        issues.push({ id: `profile:${profile.id}:zone:${zone.id}:countries`, label: `${zone.name || "Untitled zone"} has no destinations`, detail: "Select at least one country, or make it the rest-of-world zone, so it can match a checkout address.", profileId: profile.id, severity: "blocking" });
      }
      if (unknown.length > 0) {
        issues.push({ id: `profile:${profile.id}:zone:${zone.id}:unknown`, label: `${zone.name || "Untitled zone"} lists places checkout doesn't recognise`, detail: `${unknown.slice(0, 3).join(", ")}${unknown.length > 3 ? "…" : ""} won't match any customer address. Edit the zone and pick them from the country list.`, profileId: profile.id, severity: "blocking" });
      }
      const duplicates = zoneCountries.filter((country: string) => claimedCountries.has(country));
      if (duplicates.length > 0) {
        issues.push({ id: `profile:${profile.id}:zone:${zone.id}:duplicates`, label: `${zone.name || "Untitled zone"} overlaps another zone`, detail: `${duplicates.slice(0, 3).map((c) => findCountry(c)?.name || c).join(", ")}${duplicates.length > 3 ? "…" : ""} can match more than one zone. Keep each destination in one zone per profile.`, profileId: profile.id, severity: "blocking" });
      }
      zoneCountries.forEach((country: string) => claimedCountries.add(country));
      zoneCountries.forEach((country: string) => countries.add(country));
      const rates = Array.isArray(zone?.rates) ? zone.rates : [];
      rateCount += rates.length;
      if (rates.length === 0) {
        issues.push({
          id: `profile:${profile.id}:zone:${zone.id}:rates`,
          label: `${zone.name || "Untitled zone"} has no rates`,
          detail: `Add a rate in ${profile.name || "this profile"} before customers can check out for this zone.`,
          profileId: profile.id,
          severity: "blocking",
        });
      }
      const offerable = rates.filter((rate: any) => rate?.enabled !== false && (rate?.type || "flat") !== "pickup");
      if (rates.length > 0 && offerable.length === 0) {
        issues.push({ id: `profile:${profile.id}:zone:${zone.id}:offerable`, label: `${zone.name || "Untitled zone"} has no rate customers can choose`, detail: "Every rate here is switched off or is a pickup rate (pickup lives under Pickup & local). Turn on or add a shipping rate.", profileId: profile.id, severity: "blocking" });
      }
      const rateNames = new Set<string>();
      rates.forEach((rate: any) => {
        const normalizedName = String(rate?.name || "").trim().toLowerCase();
        if (!normalizedName) {
          issues.push({ id: `profile:${profile.id}:zone:${zone.id}:rate:${rate?.id}:name`, label: `${zone.name || "Untitled zone"} has an unnamed rate`, detail: "Give every delivery option a customer-facing name.", profileId: profile.id, severity: "blocking" });
        } else if (rateNames.has(normalizedName)) {
          issues.push({ id: `profile:${profile.id}:zone:${zone.id}:rate:${rate?.id}:duplicate`, label: `${zone.name || "Untitled zone"} has duplicate rate names`, detail: `“${rate.name}” appears more than once — checkout only offers one of them. Rename or delete the other.`, profileId: profile.id, severity: "blocking" });
        }
        rateNames.add(normalizedName);
        if (Number(rate?.base) < 0 || Number(rate?.additional) < 0) {
          issues.push({ id: `profile:${profile.id}:zone:${zone.id}:rate:${rate?.id}:negative`, label: `${rate?.name || "A rate"} has a negative price`, detail: "Shipping charges cannot be negative. Set the base and additional-item prices to zero or more.", profileId: profile.id, severity: "blocking" });
        }
        rateIssues(rate).forEach((msg, k) => issues.push({ id: `profile:${profile.id}:zone:${zone.id}:rate:${rate?.id}:cond${k}`, label: `${rate?.name || "A rate"}: ${msg}`, detail: "This rate could never be offered or would charge nothing by mistake. Fix it in the rate's settings.", profileId: profile.id, severity: "blocking" }));
        if (rate?.type !== "pickup" && !String(rate?.deliveryDays || "").trim()) {
          // Not a problem: checkout never invents an arrival promise. Only a neutral hint.
          hints.push({ id: `profile:${profile.id}:zone:${zone.id}:rate:${rate?.id}:delivery`, label: `${rate?.name || "A rate"} shows no transit time`, detail: "Optional: if your carrier publishes a transit time for this service, you can add it to the rate. Leave it blank rather than guess.", profileId: profile.id, severity: "warning" });
        }
      });
    }
  }

  const profileIds = new Set(profiles.map((profile) => profile.id));
  const orphaned = books.filter((book) => book.shippingProfileId && !profileIds.has(book.shippingProfileId));
  if (orphaned.length > 0) {
    issues.push({
      id: "orphaned-products",
      label: `${orphaned.length} product${orphaned.length === 1 ? "" : "s"} use a missing profile`,
      detail: "Reassign these products so checkout can resolve their shipping rules.",
      severity: "blocking",
    });
  }

  return {
    profileCount: profiles.length,
    zoneCount,
    rateCount,
    coveredCountryCount: countries.size,
    assignedProductCount: books.filter((book) => !!book.shippingProfileId).length,
    issues,
    hints,
  };
}



/** The Settings › Shipping sub tab where a problem is fixed. */
export type ShippingIssueTab = "profiles" | "carrier";

export const SHIPPING_ISSUE_TAB_LABELS: Record<ShippingIssueTab, string> = {
  profiles: "Rates",
  carrier: "Labels",
};

/** Pure: which sub tab fixes this problem. Carrier problems have ids starting with "carrier:"; everything
 * else (profiles, zones, rates, books on a missing profile) is fixed under Profiles. */
export function shippingIssueTab(issue: Pick<ShippingIssue, "id">): ShippingIssueTab {
  return String(issue?.id || "").startsWith("carrier:") ? "carrier" : "profiles";
}

/** Pure: the problems that belong on one sub tab, in their original order. */
export function issuesForTab(issues: ShippingIssue[], tab: ShippingIssueTab): ShippingIssue[] {
  return issues.filter((issue) => shippingIssueTab(issue) === tab);
}

/** Pure: Carrier & labels problems from the saved Shippo state (as `getShippoConfig` returns it). Warnings only:
 * checkout still works on profile rates. Not connecting Shippo at all is a choice, not a problem. */
export function carrierIssues(config: any): ShippingIssue[] {
  if (!config?.configured) return [];
  const issues: ShippingIssue[] = [];
  if (config.mode === "test") {
    issues.push({ id: "carrier:test-key", label: "Shippo is using a TEST key", detail: "Labels bought now are sandbox labels with no real postage. Save your live key (it starts with shippo_live_) before shipping real orders.", severity: "warning" });
  }
  if (config.dynamicRatesEnabled && (!Array.isArray(config.dynamicRateCountries) || config.dynamicRateCountries.length === 0)) {
    issues.push({ id: "carrier:live-rates-no-countries", label: "Live carrier rates are on, but no country uses them", detail: "Tick the countries that should get Shippo rates at checkout, or turn live rates off. Until then every country uses your profile rates.", severity: "warning" });
  }
  return issues;
}

/** Ready-made zones for a new profile: Canada, USA and everywhere else. */
export function starterZones(newId: () => string) {
  const rate = (name: string, base: number, additional: number, deliveryDays: string, extra: any = {}) =>
    ({ id: newId(), name, type: "flat", enabled: true, base, additional, deliveryDays, minPrice: null, maxPrice: null, ...extra });
  return [
    { id: newId(), name: "Canada", countries: ["CA"], continents: [], restOfWorld: false, rates: [
      rate("Standard Shipping", 8, 3, "3-7"), rate("Free shipping over $75", 0, 0, "3-7", { type: "free", minPrice: 75 }) ] },
    { id: newId(), name: "United States", countries: ["US"], continents: [], restOfWorld: false, rates: [ rate("Standard Shipping", 12, 4, "5-10") ] },
    { id: newId(), name: "Rest of world", countries: [], continents: [], restOfWorld: true, rates: [ rate("International Shipping", 20, 6, "10-21") ] },
  ];
}
