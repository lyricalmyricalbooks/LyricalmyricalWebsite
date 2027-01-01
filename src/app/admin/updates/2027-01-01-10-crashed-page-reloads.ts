import type { AppUpdate } from "../appUpdates";

export default {
  id: "crashed-page-reloads",
  date: "2027-01-01",
  title: "A crashed shop page tries again by itself",
  summary: "If a shop page fails to open, it now reloads once before showing \"Something went wrong\", and the bag is kept. Checkout never reloads itself, so a payment is not interrupted. You still see the error under Errors readers met.",
  links: [{ label: "Open Overview", tab: "overview" }],
} satisfies AppUpdate;
