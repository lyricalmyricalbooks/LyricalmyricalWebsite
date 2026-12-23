import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-seven",
  date: "2026-12-23",
  title: "Loading, empty and error screens, menus and forms redrawn",
  summary:
    "While a page loads you now see the shape of its rows instead of a lone spinner, and empty or failed pages have a small drawing. Counts on Orders, Messages and Reviews show a dash until the real number arrives, so a slow connection no longer looks like 0 orders. The Undo button on pop-up messages is readable again. Menus have clearer icons, New discount shows each kind of offer with its own icon, Add widgets marks each topic, and a new book without photos gets a drawn cover with its title. Checked with sample orders on desktop, phone and at night, not with your live data.",
  links: [
    { label: "Open Orders", tab: "orders" },
    { label: "Open Discounts", tab: "discounts" },
    { label: "Open Books", tab: "catalog" },
  ],
} satisfies AppUpdate;
