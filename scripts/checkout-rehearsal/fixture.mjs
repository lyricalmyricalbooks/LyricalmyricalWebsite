// The small made-up shop every rehearsal case starts from. Never the live catalogue: a sold-out book or a new shipping price
// there must not fail a pull request. Prices are chosen so each total is easy to check by hand.
const now = new Date().toISOString();
const book = (id, title, more) => ({
  title, slug: id, status: "published", productType: "book", format: "Hardcover", categories: ["Books"], photos: [], price: 0, retailPrice: 0,
  description: "A book that exists only in the checkout rehearsal.", weight: "600 g", shippingProfileId: "general-profile", trackInventory: true,
  allowBackorder: false, sortOrder: 10, createdAt: now, updatedAt: now, ...more,
});
const zone = (id, name, countries, base, restOfWorld = false) => ({
  id, name, countries, continents: [], restOfWorld,
  rates: [{ id: `${id}-standard`, name: "Standard Shipping", type: "flat", base, additional: 5, enabled: true, deliveryDays: "3-7" }],
});

export const SIGNED = 75;
export const POSTAGE = { canada: 14, us: 18, world: 25 };
export const RATES = { usd: 0.7, eur: 0.65 };

export const fixture = () => ({
  "books/rehearsal-book": book("rehearsal-book", "The Rehearsal Book", {
    price: SIGNED, retailPrice: SIGNED, stockLevel: 10,
    variants: [
      { id: "signed", name: "Signed Copy", price: SIGNED, stock: 5, stockLevel: 5 },
      { id: "unsigned", name: "Unsigned Copy", price: 70, stock: 5, stockLevel: 5 },
    ],
  }),
  "books/rehearsal-gift-card": book("rehearsal-gift-card", "The Rehearsal Gift Card", {
    productType: "giftCard", format: "Gift card", price: 50, retailPrice: 50, trackInventory: false, sortOrder: 20, weight: "",
  }),
  "shipping-profiles/general-profile": {
    name: "General", isDefault: true, createdAt: now, updatedAt: now,
    zones: [zone("ca", "Canada", ["CA"], POSTAGE.canada), zone("us", "United States", ["US"], POSTAGE.us), zone("world", "Rest of world", [], POSTAGE.world, true)],
  },
  "settings/exchangeRates": { base: "CAD", ...RATES, source: "rehearsal", fetchedAt: now, lastAttemptAt: now, lastError: null },
  "settings/website": {
    info: { name: "Rehearsal Books", email: "shop@example.com" },
    inventory: { tracking: true, overselling: false }, taxes: { collect: false, rates: [] }, checkout: {},
    design: { showOrderNote: true },
    location: { street: "1 Test St", city: "Toronto", state: "Ontario", country: "Canada", zip: "M5V 1A1" },
    payments: { testMode: false, stripe: { connected: true, publicKey: `pk_live_${"rehearsal".repeat(3)}` } },
    localFulfillment: { enabled: true, deliveryZones: [], pickupLocations: [{ id: "studio", name: "Local pickup (Toronto)", price: 0, enabled: true, postalPrefixes: ["M"], estimate: "Ready in 1–2 business days", address: { street: "", city: "Toronto", state: "ON", country: "Canada", zip: "" } }] },
  },
});
