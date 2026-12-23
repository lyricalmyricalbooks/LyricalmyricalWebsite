import type { AppUpdate } from "../appUpdates";

export default {
  id: "lighter-shop-pages",
  date: "2026-12-23",
  title: "Shop pages download less before they work",
  summary: "Every shop page was fetching code that only checkout, accounts and the admin need. Pages now skip it: about 40% less script on the home and book pages, and in our slow-phone test they became usable 2 to 4 seconds sooner. Screen readers can also jump straight to the content of custom pages, the wishlist, order tracking and accounts, and the bag button reads out how many items are in the bag. Nothing looks different.",
  links: [
    { label: "See page speed in Overview", tab: "overview" },
  ],
} satisfies AppUpdate;
