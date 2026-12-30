// "You can buy it first, Maya": the box above Add to bag for a reader the shop lets in before everyone else (Promote ›
// Launches; features/site/earlyAccess.ts). On by default: nobody sees it until early buying is opened for a book.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-early-access",
  style: {
    group: "productPage", subsection: "Extras on the page", after: "showPdpAskQuestion", subsectionAfter: "showPdpAskQuestion",
    fields: [
      { key: "showPdpEarlyAccess", label: "Early buying box (“You can buy it first” above Add to bag, only for the readers you let in; choose them in Launches; words: Text & labels › Product page)", kind: "toggle", defaultValue: true },
      { key: "pdpEarlyBg", label: "Early buying box: background", kind: "color" },
      { key: "pdpEarlyText", label: "Early buying box: words and outline", kind: "color" },
    ],
  },
  copy: {
    group: "Product page", after: "comingSoonAlertSuccess",
    fields: [
      { key: "pdpEarlyHeadingNamed", label: "Early buying · heading", default: "You can buy it first, {name}", hint: "Shown to a reader you let in before everyone else (Promote › Launches). Use {name}." },
      { key: "pdpEarlyHeading", label: "Early buying · heading without a name", default: "You can buy it first", hint: "Used when the shop doesn't know their name." },
      { key: "pdpEarlyLine", label: "Early buying · line under the heading", multiline: true, default: "It isn't on sale to everyone yet." },
      { key: "pdpEarlyLimit", label: "Early buying · how many each", default: "Up to {count} copies each.", hint: "Follows the line above when there is a limit. Use {count}." },
      { key: "pdpEarlyLimitOne", label: "Early buying · one each", default: "One copy each." },
      { key: "pdpEarlyDoneHeading", label: "Early buying · heading, already bought", default: "You already have yours" },
      { key: "pdpEarlyDone", label: "Early buying · already bought", multiline: true, default: "It goes on sale to everyone soon.", hint: "Shown to a reader who bought as many as one person may." },
      { key: "pdpEarlyGoneHeading", label: "Early buying · heading, early copies all sold", default: "The early copies are all sold" },
      { key: "pdpEarlyGone", label: "Early buying · early copies all sold", multiline: true, default: "The rest go on sale to everyone soon.", hint: "Shown when only the copies you kept for everyone else are left." },
    ],
  },
  regions: {
    group: "productContent", after: "productBoxSet", files: ["features/site/extras/pdp-early-access/EarlyAccessBox.tsx"],
    fields: [{ id: "productEarlyAccess", label: "Early buying (above Add to bag, only for readers you let in)" }],
  },
} satisfies StorefrontFeature;
