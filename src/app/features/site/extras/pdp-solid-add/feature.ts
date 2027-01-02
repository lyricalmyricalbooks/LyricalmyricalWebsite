// Add to bag filled with the button colour whatever the shop's button style, with the price on computers (BookDetail.tsx).
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-solid-add",
  style: {
    group: "productPage", subsection: "Title & add-to-bag button", subsectionAfter: "productCtaSize", after: "productCtaSize",
    fields: [
      { key: "pdpSolidAdd", label: "Add to bag filled with your button colour, with the price on it on computers", kind: "toggle", defaultValue: false },
    ],
  },
  copy: {
    group: "Product page", after: "addToBagLabel",
    fields: [
      { key: "addToBagWithPrice", label: "Add to bag with the price (computers)", default: "{label}, {price}", hint: "{label} is your Add to bag wording and {price} the price of the edition picked." },
    ],
  },
} satisfies StorefrontFeature;
