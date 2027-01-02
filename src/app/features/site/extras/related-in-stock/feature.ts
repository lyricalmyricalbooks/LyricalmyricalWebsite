// Suggested books people can buy, with who made them (see relatedInStock.ts). Display only.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "related-in-stock",
  style: {
    group: "productPage", subsection: "Extras on the page", subsectionAfter: "relatedByArtist", after: "relatedByArtist",
    fields: [
      { key: "relatedInStock", label: "Suggested books: the ones people can buy come first", kind: "toggle", defaultValue: false },
      { key: "relatedShowArtist", label: "Suggested books: the artist’s name under each title", kind: "toggle", defaultValue: false },
    ],
  },
  copy: {
    group: "Product page", after: "relatedHeading",
    fields: [
      { key: "relatedInStockHeading", label: "Related products heading when every book can be bought", default: "More books you can buy now", hint: "Used while Style › Book page › “the ones people can buy come first” is on and nothing in the row is sold out." },
    ],
  },
} satisfies StorefrontFeature;
