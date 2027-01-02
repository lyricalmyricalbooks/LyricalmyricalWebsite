// The full-screen phone menu's list: lines between links, the shop's own pages, one page that stands out (MobileStorefrontNav.tsx).
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "phone-menu-links",
  style: {
    group: "header", subsection: "Header layout", subsectionAfter: "phoneMenuFoldSubs", after: "phoneMenuFoldSubs",
    fields: [
      { key: "phoneMenuLines", label: "Full-screen phone menu: lines between the links, and search, wishlist and currency in one row at the foot", kind: "toggle", defaultValue: false },
      { key: "phoneMenuMore", label: "Full-screen phone menu: links to your artists and to order tracking", kind: "toggle", defaultValue: false },
      { key: "phoneMenuHighlight", label: "Full-screen phone menu: the link that stands out in your announcement colour", kind: "link" },
    ],
  },
  copy: {
    group: "Header", after: "navMenu",
    fields: [
      { key: "phoneMenuArtists", label: "Phone menu: artists link", default: "Artists" },
      { key: "phoneMenuTrack", label: "Phone menu: order tracking link", default: "Track order" },
    ],
  },
} satisfies StorefrontFeature;
