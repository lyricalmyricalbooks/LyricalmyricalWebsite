import type { AppUpdate } from "../appUpdates";

export default {
  id: "colophon-round-four",
  date: "2026-12-22",
  title: "Pop-ups and sub tabs redrawn, and a tidier phone",
  summary: "Opening or making a gift card now shows the card itself, with its balance, expiry and code. A new, edited or shared discount shows the coupon a shopper gets, and it changes as you type. Replying to a review shows the review you are answering, the address and shipping price forms are shorter, menus have icons, and the Books list fits on the screen. On the phone, Books shows two covers across and the shop's name is no longer cut off. Checked on sample data on desktop, phone and at night; your public shop looks the same.",
  links: [{ label: "Open Gift cards", tab: "giftCards" }, { label: "Open Books", tab: "catalog" }, { label: "Open Reviews", tab: "reviews" }],
} satisfies AppUpdate;
