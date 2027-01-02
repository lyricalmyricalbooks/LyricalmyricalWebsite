// A few books to buy where a shopper would otherwise reach a dead end: a page that isn't there, an empty wishlist
// (see RescueBooks.tsx). The empty bag has its own switch (cartDrawerEmptyPicks). Display only.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "rescue-books",
  style: {
    group: "customPages", subsection: "What custom pages show", subsectionAfter: "showNotFoundBack", after: "showNotFoundBack",
    fields: [
      { key: "showRescueBooks", label: "Books to buy on a missing page and in an empty wishlist", kind: "toggle", defaultValue: false },
    ],
  },
  copy: {
    group: "Custom pages & 404", after: "notFoundBack",
    fields: [
      { key: "rescueTitle", label: "Missing page with books: heading", default: "That page has gone." },
      { key: "rescueLine", label: "Missing page with books: line under it", default: "These books haven’t." },
      { key: "rescueWishlist", label: "Empty wishlist with books: heading over them", default: "Books to start with" },
      { key: "rescueButton", label: "Missing page with books: button", default: "See all books" },
    ],
  },
  regions: {
    group: "recoveryLayout", after: "notFoundHeading", files: ["features/site/extras/rescue-books/RescueBooks.tsx"],
    fields: [
      { id: "rescueBooks", label: "Books on a missing page or empty wishlist" },
    ],
  },
} satisfies StorefrontFeature;
