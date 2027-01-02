// Editions as big buttons with their prices, the cheapest one chosen (see EditionBoxes.tsx). Display only.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "pdp-edition-boxes",
  style: {
    group: "productCard", subsection: "Edition choices", after: "pdpEditionPicker",
    fields: [
      { key: "pdpEditionBoxes", label: "Editions as big buttons with their prices, the cheapest one already chosen (instead of the edition picker above)", kind: "toggle", defaultValue: false },
    ],
  },
} satisfies StorefrontFeature;
