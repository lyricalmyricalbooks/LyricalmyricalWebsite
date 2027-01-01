import type { AppUpdate } from "../appUpdates";

export default {
  id: "inventory-covers",
  date: "2027-01-01",
  title: "Your book covers go to the inventory app",
  summary: "The website now sends the first photo of each matched book to your inventory app, which shows it wherever the book is named. Change a book's first photo here and the inventory app follows within the hour.",
  links: [{ label: "Open Books", tab: "catalog" }],
} satisfies AppUpdate;
