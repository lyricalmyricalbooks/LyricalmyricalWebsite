// How an artist's page and the list of artists can be laid out (Studio › Artist page, All artists). Nothing set = as they always were.
import type { Artist } from "./artistPages.mjs";
import { regionValue } from "./storefrontRegions";

export const ARTIST_LAYOUTS = [
  { id: "", label: "Words, then books" }, { id: "cover", label: "Big cover beside" }, { id: "beside", label: "Books beside" }, { id: "books", label: "Books first" },
] as const;
export const ARTISTS_LAYOUTS = [{ id: "", label: "Covers" }, { id: "rows", label: "Photo and words" }, { id: "names", label: "Big names" }] as const;
export type ArtistLayout = typeof ARTIST_LAYOUTS[number]["id"];
export type ArtistsLayout = typeof ARTISTS_LAYOUTS[number]["id"];

/** "Big cover beside" needs a photo; an artist without one gets the ordinary page. */
export function artistLayout(design: any, artist: Pick<Artist, "books">): ArtistLayout {
  const id = ARTIST_LAYOUTS.find(l => l.id === design?.artistPageLayout)?.id || "";
  return id === "cover" && !artist.books.some(b => b.photos?.[0]?.url) ? "" : id;
}
export const artistsLayout = (design: any): ArtistsLayout => ARTISTS_LAYOUTS.find(l => l.id === design?.artistsPageLayout)?.id || "";

/** Books in a row at each width, for choosing how large a photo to download. */
export function gridSteps(design: any, usual: number): { from: number; cols: number }[] {
  const own = (device: "desktop" | "tablet" | "mobile", otherwise: number) => Math.round(Number(regionValue(design?.regions, "artistBooks", "Columns", device))) || otherwise;
  return [{ from: 0, cols: own("mobile", 2) }, { from: 768, cols: own("tablet", usual === 4 ? 3 : 2) }, { from: 1024, cols: own("desktop", usual) }];
}
