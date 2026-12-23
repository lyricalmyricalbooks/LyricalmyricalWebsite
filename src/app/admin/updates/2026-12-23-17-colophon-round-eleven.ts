import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-eleven",
  date: "2026-12-23",
  title: "Studio, returns and the book editor are redrawn",
  summary:
    "Studio, where you design your shop, now matches the rest of your admin: every panel, setting group, picker and pop-up is redrawn, with small coloured marks so you can tell sections apart. A customer's return is one clear card with its steps, the books with their covers and what to do next. In the book editor, Book page rows are one tidy table and the picture editor is easier to read. On a phone, the menu behind the three dots no longer opens off the edge of the screen. Harmless questions such as Mark paid now have a black button; red is kept for things that cannot be undone. Your shop's own pages did not change. Checked with sample books and orders, not with your live data.",
  links: [
    { label: "Open Orders", tab: "orders" },
    { label: "Open Books", tab: "catalog" },
  ],
} satisfies AppUpdate;
