import type { AppUpdate } from "../appUpdates";

export default {
  id: "bookshops-pickup-dropoff",
  date: "2026-12-23",
  title: "Bookshops can pick up their order or have it dropped off",
  summary: "When a bookshop checks its order it now chooses how to get the books: shipped, picked up, or dropped off by you. Pickup and drop-off are free. Every bookshop can pick up; drop-off is offered to shops in your pickup area, which is Toronto today. Your order page, the emails and the drafted invoice follow the choice. Tried in a real browser with made-up shops; no real order was placed.",
  links: [
    { label: "Open Bookshops", tab: "bookshops" },
  ],
} satisfies AppUpdate;
