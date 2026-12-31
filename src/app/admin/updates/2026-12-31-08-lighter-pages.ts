import type { AppUpdate } from "../appUpdates";

export default {
  id: "lighter-pages",
  date: "2026-12-31",
  title: "Your shop's pages are a little lighter",
  summary: "Every shop page used to download notes that only Studio needs. They now stay in the admin, so each page has about 13 KB less to fetch before it works, around 3% less. Nothing looks or reads differently: the page tests check that every word of your shop is still there.",
  links: [{ label: "Open Studio", tab: "design" }],
} satisfies AppUpdate;
