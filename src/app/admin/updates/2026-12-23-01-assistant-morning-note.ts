import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-morning-note",
  date: "2026-12-23",
  title: "Your Assistant has a morning note, a record and your rules",
  summary: "The Assistant now opens with a short list of what is worth doing today in the website and the inventory app, each with one button. You can give it standing rules, such as reordering a book when it drops under 10 copies, and take them away again. Record shows everything it was asked, what it looked at, what it prepared and why, what you answered and what it cost, with Undo. When an answer is wrong, press This was wrong and say what it should have done: that becomes a question it practises. It now practises by itself every week and after every update, and rests if it doesn't pass, so it rests for a short while after this update too. Customer contact details are never kept. Checked on sample data on desktop, phone and at night.",
  links: [{ label: "Open the Assistant", tab: "assistant" }],
} satisfies AppUpdate;
