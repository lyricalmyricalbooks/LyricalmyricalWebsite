import type { AppUpdate } from "../appUpdates";

export default {
  id: "new-designer-screen",
  date: "2026-12-30",
  title: "A new screen for the Design studio",
  summary: "Your page now fills the window, with Parts, Add, Look and Find along the top. Click anything on the page and its settings open beside it; close them and the page has the whole window again. Every change saves by itself as a private draft, and shoppers see it only when you press Publish. On a phone the four tools sit at the bottom and settings slide up. Pages, Navigation, Text & labels, Media, Themes and everything else are under the ⋯ button. The old designer is there too: choose Use the old designer. Your shop itself looks exactly the same.",
  links: [{ label: "Open the Design studio", tab: "settings", settingsTab: "designer" }],
} satisfies AppUpdate;
