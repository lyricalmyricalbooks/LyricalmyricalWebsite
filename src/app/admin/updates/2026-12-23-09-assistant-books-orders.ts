import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-books-orders",
  date: "2026-12-23",
  title: "Ask the Assistant about any book detail, order or customer",
  summary: "The Assistant can now prepare changes to everything about a book: author, ISBN, size, weight, pages, categories, tags, editions, pre-orders, coming soon and more. It can also hold or release orders, mark them packed, correct an address, archive finished ones and write a customer's note, and it gives you a button to print packing slips or a pick list. Everything still waits for your yes and can be undone, and none of it emails a customer. It has to pass its practice again before it can prepare changes; until then it only answers questions.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
