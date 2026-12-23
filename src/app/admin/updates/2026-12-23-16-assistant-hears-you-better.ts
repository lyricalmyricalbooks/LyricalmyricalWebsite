import type { AppUpdate } from "../appUpdates";

export default {
  id: "assistant-hears-you-better",
  date: "2026-12-23",
  title: "The Assistant mixes up fewer requests",
  summary: "In its last practice the Assistant got 167 of 174 right, and five times it prepared something close to what was asked, but not it. Those are fixed: \"cancel the last order\" is never turned into a refund, \"take pre-orders\" no longer plans a whole launch, a signed edition only the website sells is counted here, books that came back from a fair are counted as returns, and \"this code should only work on two books\" changes the code. It also no longer says a change is ready when there is no card. The Assistant's settings now say plainly what waits for your own press. Checked with tests on a made-up shop; its practice runs again after this update.",
  links: [
    { label: "Open the Assistant's settings", tab: "assistant" },
  ],
} satisfies AppUpdate;
