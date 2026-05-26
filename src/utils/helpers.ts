
import { FEATURED_ARTWORK_IDS } from "./constants.ts";

export function getRandomFeaturedArtworkId() {
  return FEATURED_ARTWORK_IDS[Math.floor(Math.random() * FEATURED_ARTWORK_IDS.length)];
}