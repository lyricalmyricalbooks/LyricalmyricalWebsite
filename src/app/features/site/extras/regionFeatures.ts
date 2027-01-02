// The extras' click-to-edit regions, and nothing else of them: shop pages read these, while the names of their Style
// controls and words are for Studio. In the built shop vite.config.ts (shopDataOnly) puts the finished list here, so
// shoppers don't download every extra's labels (2 January 2027: about 10 KB on every page).
import type { StorefrontFeature } from "./featureKit";
import { STOREFRONT_FEATURES } from "./registry";

export const REGION_FEATURES: StorefrontFeature[] = STOREFRONT_FEATURES.flatMap(({ id, regions }) => (regions ? [{ id, regions }] : []));
