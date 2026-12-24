import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-really-ready",
  date: "2026-12-24",
  title: "The Assistant only says \"ready\" when it is",
  summary: "The Assistant could say a change was ready for your yes when nothing had been prepared, if it worded it in a way the app didn't recognise. The app now checks every sentence, sends the answer back once to be done properly, and tells you plainly if it still couldn't. When you ask what is waiting for you, it can now also tell you about changes waiting for your yes without that being mistaken for a false claim. Checked with automatic tests.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
