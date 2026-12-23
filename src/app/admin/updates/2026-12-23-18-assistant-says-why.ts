import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-says-why",
  date: "2026-12-23",
  title: "The Assistant tells you why it couldn't",
  summary: "When the Assistant can't get a change ready, it now says what stood in the way instead of only asking you to try again. \"Owl & Page can order from us at 45%\" approves a shop that is still waiting, on those terms, in one card. It also no longer says a button is there when it isn't, and finds a review to delete by the name you give. These came out of its latest practice on a made-up shop, which it sits again after this update.",
  links: [
    { label: "Open the Assistant", tab: "assistant" },
  ],
} satisfies AppUpdate;
