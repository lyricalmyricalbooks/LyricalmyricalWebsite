// Stand-ins for the inventory link tests: the in-memory database (memoryDb.mjs) and inventoryLinkStore.js.
// Not a test file itself.
export { fakeDb, resetClock, tick } from "./memoryDb.mjs";
export function fakeStore({ failWrites = false } = {}) {
  const store = {
    orders: {}, feeds: {}, replies: [], shipments: [], heartbeats: 0, writes: 0,
    heartbeat: async () => { store.heartbeats += 1; },
    pastOrders: [],
    markPastOrders: async ({ from, at }) => {
      if (store.failPastOrders) throw new Error("UNAVAILABLE");
      store.pastOrders.push({ from, at });
    },
    writeWebsiteOrder: async (id, web) => {
      if (failWrites) throw new Error("PERMISSION_DENIED");
      const cur = store.orders[id]?.web;
      if (cur && cur.hash === web.hash) return "same";
      if (cur && cur.sourceUpdatedAt > web.sourceUpdatedAt) return "older";
      store.writes += 1;
      const prev = store.orders[id] || {};
      store.orders[id] = { ...prev, web, pending: true, pendingSince: prev.pending && prev.pendingSince ? prev.pendingSince : new Date().toISOString() };
      return "written";
    },
    waitingShipments: async () => store.shipments,
    replyShipment: async (id, hash, reply) => { store.replies.push({ id, hash, ...reply }); return true; },
    readFeeds: async ids => Object.fromEntries(ids.filter(id => store.feeds[id]).map(id => [id, store.feeds[id]])),
    pendingSummary: async () => ({ count: 0, oldestSince: null }),
    readAppHeartbeat: async () => store.appDoc || null,
    websiteSide: null, shopCatalog: null, websiteSideWrites: 0,
    writeWebsiteSide: async side => { store.websiteSideWrites += 1; store.websiteSide = side; },
    writeShopCatalog: async catalog => { store.shopCatalog = catalog; },
    serviceAccountEmail: async () => "123-compute@developer.gserviceaccount.com",
    checkConnection: async () => (store.connected === false ? { ok: false, problem: "not-granted", serviceAccount: "sa" } : { ok: true, serviceAccount: "sa" }),
    readCatalog: async () => store.catalog || [{ id: "hound", title: "The Hound" }, { id: "altrove", title: "Altrove" }],
  };
  return store;
}
