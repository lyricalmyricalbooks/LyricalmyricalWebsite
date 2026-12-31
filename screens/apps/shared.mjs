// The practice copy all three screens share: the real pages on made-up records (scripts/admin-shots swaps Firestore for
// scripts/admin-shots/fakeFirestore.js), so nothing here can read or write the live shop.
export const PRACTICE = {
  viteConfig: "scripts/admin-shots/vite.config.mjs", file: "index.html",
  leaveOut: ["spa-fallback-base", "canonical-host", "preload-shop-chrome"],
  tokens: ["--os-", "--rp-", "--corner-"],
  night: () => {
    for (const e of document.querySelectorAll("[data-rp-appearance]")) e.setAttribute("data-rp-appearance", "dark");
    for (const e of document.querySelectorAll("[data-admin-theme]")) e.setAttribute("data-admin-theme", "dark");
  },
};
export const LOOK = {
  popups: ["Dialog", "Drawer", "ConfirmDialog", "Sheet", "AlertDialog"], menus: ["ActionMenu"], folds: ["SectionCard"],
  kit: ["src/app/admin/riso/components.tsx", "src/app/components/ui/"],
};
