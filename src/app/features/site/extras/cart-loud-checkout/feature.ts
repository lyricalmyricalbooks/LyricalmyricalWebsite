// The bag's Checkout button as its loudest part: filled, with the total on it, and the suggested book's button as a link
// (CartDrawer.tsx, cartDrawerStyle.ts). Display only: the server prices the order.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "cart-loud-checkout",
  style: {
    group: "cartDrawer", subsection: "Total & checkout button", subsectionAfter: "cartDrawerTotalSize", after: "cartDrawerCheckoutShadow",
    fields: [
      { key: "cartDrawerLoudCheckout", label: "Checkout button filled, with the total on it (and the suggested book as a quiet link)", kind: "toggle", defaultValue: false },
    ],
  },
  copy: {
    group: "Cart", after: "cartCheckoutButton",
    fields: [
      { key: "cartCheckoutTotal", label: "Checkout button with the total", default: "Checkout, {amount}", hint: "Used while Style › Cart drawer › “Checkout button filled, with the total on it” is on." },
      { key: "cartUpsellAddQuiet", label: "Suggested book as a link", default: "Add this too" },
    ],
  },
} satisfies StorefrontFeature;
