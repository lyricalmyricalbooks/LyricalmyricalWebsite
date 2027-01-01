import type { AppUpdate } from "../appUpdates";

export default {
  id: "phone-app",
  date: "2027-01-01",
  title: "The admin is a real phone app now",
  summary: "On a phone, the admin opens on what needs you today, with Orders, Books and People one tap away and a Pack button that is always there. Packing fills the screen with one parcel: check the address, tick the books, slide to pay the postage, and the next one comes up. Hand over every parcel at the counter in one go, answer messages and reviews, and change a price or a count from a book's own page. Your phone's Back button works everywhere. Prefer the earlier layout? It is under Everything else. Nothing changes on a computer.",
  links: [{ label: "Open Orders", tab: "orders" }],
} satisfies AppUpdate;
