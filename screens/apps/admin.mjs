// The admin, on the practice shop.
import fs from "node:fs";
import path from "node:path";
import { LOOK, PRACTICE } from "./shared.mjs";

// Every page address the menu names, read from the menu file itself.
const pages = ({ root }) => {
  const nav = fs.readFileSync(path.join(root, "src/app/admin/riso/nav.ts"), "utf8");
  const list = nav.slice(nav.indexOf("export const NAV"), nav.indexOf("export const SETTINGS_ITEM_PREFIX"));
  const settings = list.slice(list.indexOf('id: "settings"'));
  const top = [...list.matchAll(/\{ id: "([^"]+)", label: /g)].map((m) => m[1]);
  const sub = [...settings.matchAll(/\{ id: "([^"]+)", label: /g)].map((m) => m[1]).filter((id) => id !== "settings");
  return [...top.filter((id) => !sub.includes(id)), ...sub.map((id) => `settings/${id}`)];
};

// Pages behind the menu's pages, then the states a page can be in (empty, loading, failed).
const BEHIND = ["overview/sales", "overview/titles", "overview/visitors", "orders/o1266", "inventory/link"];
const STATES = [["orders", "empty=orders"], ["orders", "fail=orders"], ["orders", "hold=orders"]];

export default {
  ...PRACTICE, name: "admin", pages,
  papers: { print: ["src/app/admin", "src/styles"] },
  dirs: ["src/app/admin"],
  look: { ...LOOK, skip: ["src/app/admin/studio/"] },
  // Shared parts a button is drawn by: it is named after the screen that uses them, not after these.
  parts: ["src/app/admin/riso/components.tsx"],
  // The frame round every page: each of its buttons is pressed once, not again on every page.
  once: ["Sidebar", "Topbar", "GlobalSearch", "ShopStatusMenu", "DrawerAccount", "WhatsNew", "Breadcrumbs", "AssistantButton"],
  skip: [],
  ready: "main",
  address: (s) => `admin?debug=true${s.query ? `&${s.query}` : ""}#${s.page}`,
  /** Out to a light page and back: the page starts over with the practice shop's records still loaded. */
  async leave(page, start) {
    if (start.page.startsWith("settings/")) return false;
    await page.evaluate(() => { location.hash = "settings/taxes"; });
    await page.waitForTimeout(400);
    await page.evaluate((h) => { location.hash = h; }, start.page);
    await page.waitForTimeout(1200);
    return true;
  },
  async starts() {
    return [...[...pages({ root: process.cwd() }), ...BEHIND].map((page) => ({ page })), ...STATES.map(([page, query]) => ({ page, query, shallow: true }))];
  },
};
