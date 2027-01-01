import type { AppUpdate } from "../appUpdates";

export default {
  id: "visitor-books-readers",
  date: "2027-01-01",
  title: "See how each book and reader does",
  summary: "Visitors has two new tabs. Books says in one line how a book is doing and what to do next, then shows how many opened it, looked through its photos, bagged it and bought it, and who sent them. It also lists hidden gems, books opened and rarely bagged, books bought together, sold-out books people still want, and a new book's first 30 days. Readers shows who is new and who came back, which countries look but don't buy, how long people take to buy, and searches that found nothing, with a button to add the word to a book.",
  links: [{ label: "Open Visitors", tab: "overview" }],
} satisfies AppUpdate;
