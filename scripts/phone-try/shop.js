// The practice shop's books and settings: the press's own titles and covers, and nothing else that is real. Everything
// about orders, readers and money comes from scripts/admin-shots/seed.js, which makes it up. seed.js reads this where it
// would read a local copy of the live shop (vite.config.mjs swaps it in).
const cover = (i) => new URL(`covers/${i}.jpg`, document.baseURI).href;
const BOOKS = [
  ["collections-1", "Lyricalmyrical Collections #1", "Collective photobook", 65, 700], ["the-hound", "The Hound", "Ian Willms", 70, 900],
  ["oltre-il-tempo", "Oltre il Tempo", "Isabella Tortola", 42, 400], ["sistema-non-autorizzato", "Sistema_non_autorizzato", "Maria Luna Tucci", 50, 500],
  ["cream-show", "Cream Show", "Anthea Lasis", 30, 300], ["injured-zine", "INJURED? Zine", "With Subverso Magazines", 20, 200],
  ["un-fantastico-altrove", "Un Fantastico Altrove", "Silvia Clo Di Gregorio", 64, 800], ["content-unaware", "Content Unaware", "Domenico Pendino", 20, 300],
  ["archaeology-of-presence", "Archaeology of Presence", "Leporello, fold out", 43, 400],
];
const now = Date.now(), ago = (n) => new Date(now - n * 864e5).toISOString();
export const live = {
  books: BOOKS.map(([id, title, subtitle, retailPrice, weight], i) => ({
    id, slug: id, title, subtitle, retailPrice, weight, status: "published", trackInventory: true, categories: [i === 5 ? "Zines" : "Photobooks"], tags: [], variants: [], sortOrder: i, createdAt: ago(200 - i),
    photos: [{ url: cover(i), altText: `The cover of ${title}` }], description: "Practice words. In your shop, the book's own description is here.",
  })),
  settings: {
    info: { name: "Lyricalmyrical Books", storeName: "Lyricalmyrical Books", email: "shop@example.com", website: "https://example.com" }, location: { street: "12 Example Street", city: "Toronto", state: "Ontario", zip: "M5V 0A1", country: "Canada" },
    inventory: { lowStockThreshold: 5 },
    payments: {
      testMode: false, stripe: { connected: true, email: "shop@example.com", publicKey: "pk_live_practice000000000000000000", secretKeyStored: true, applePay: true, googlePay: true }, paypal: { connected: true, email: "shop@example.com", clientId: "practice-paypal-client-id", clientSecretStored: true },
      manualMethods: [{ id: "manual_1", type: "bank", name: "E-transfer", instructions: "Send it to shop@example.com and write your order number in the message.", enabled: true }], footerBadges: ["visa", "mastercard", "paypal", "applepay", "googlepay"],
    },
    policies: { shipping: "Practice words about shipping.", returns: "Practice words about returns.", privacy: "Practice words about privacy.", terms: "Practice words about terms.", legal: "" },
  },
};
/** Books that aren't out yet, for Launches (scripts/admin-shots/launches.mjs names them). */
export const coming = [["low-tide", "Low Tide", "P. Moreau", 6], ["glass-orchard", "Glass Orchard", "L. Byrne", 30], ["blue-hour", "Blue Hour", "N. Haddad", 0], ["quiet-hours", "Quiet Hours", "D. Osei", 75]]
  .map(([id, title, subtitle, days], i) => ({ id, slug: id, title, subtitle, retailPrice: 48, status: id === "quiet-hours" ? "draft" : "published", trackInventory: true, stockLevel: 60, comingSoon: true, ...(days ? { publishDate: new Date(now + days * 864e5).toISOString().slice(0, 10) } : {}), categories: ["Photobooks"], tags: [], variants: [], photos: [], sortOrder: 40 + i, createdAt: ago(20) }));
