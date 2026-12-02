import type { Section } from "./studioModel";

export type BookstoreRecipe = {
  id: string;
  label: string;
  summary: string;
  types: string[];
};

export const BOOKSTORE_RECIPES: BookstoreRecipe[] = [
  {
    id: "book-launch",
    label: "Book Launch / Pre-order",
    summary: "Hero + Book spotlight + Praise + Countdown + FAQ + Newsletter",
    types: ["HeroSection", "BookSpotlightSection", "PraiseQuotesSection", "CountdownSection", "FAQSection", "NewsletterSection"],
  },
  {
    id: "press-kit",
    label: "Press & Praise Kit",
    summary: "Hero + Praise quotes + Collage + Editorial notes",
    types: ["HeroSection", "PraiseQuotesSection", "ImageCollageSection", "RichTextSection"],
  },
  {
    id: "reading-list",
    label: "Curated Reading List",
    summary: "Hero + Featured collection + Staff notes + Newsletter",
    types: ["HeroSection", "FeaturedCollectionSection", "StaffNotesTableSection", "NewsletterSection"],
  },
  {
    id: "imprint-about",
    label: "About the Imprint",
    summary: "Hero + Image & text + Stats + Contact form",
    types: ["HeroSection", "ImageWithTextSection", "StatsCounterSection", "ContactFormSection"],
  },
];

/** Builds a fresh stack of sections for `recipeId` using the caller's section factory. */
export function buildRecipeSections(recipeId: string, makeSection: (type: string) => Section | null): Section[] {
  const recipe = BOOKSTORE_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return [];
  return recipe.types.map((t) => makeSection(t)).filter((s): s is Section => Boolean(s));
}
