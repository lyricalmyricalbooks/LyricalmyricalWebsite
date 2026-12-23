import type { AppUpdate } from "../appUpdates";

export default {
  id: "extra-security-layers",
  date: "2026-12-23",
  title: "Extra protection for your website",
  summary: "A full security check of the shop found no way in for a stranger. Three extra layers were added: a shopper's saved bag can only be opened with its own long random link, never by knowing their email; every page now tells the browser to refuse being shown inside someone else's site, and to refuse the camera, microphone and location; and the automatic checks that publish the site can only read its code, not change it. Nothing looks or works differently for shoppers.",
  links: [
    { label: "See your orders", tab: "orders" },
  ],
} satisfies AppUpdate;
