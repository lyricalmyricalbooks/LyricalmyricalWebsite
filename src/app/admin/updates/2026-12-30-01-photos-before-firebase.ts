import type { AppUpdate } from "../appUpdates";

export default {
  id: "photos-before-firebase",
  date: "2026-12-30",
  title: "Shop pages show their main photo a little sooner",
  summary: "On a slow phone, code the shop needs a moment later was downloading at the same time as the main photo. It now waits its turn. In our slow-phone test the main photo on the home and book pages appeared about 0.3 seconds sooner, and the bag button took about as long as before. Empty heading lines used as gaps on your pages are no longer read aloud by screen readers. Nothing looks different.",
  links: [{ label: "See page speed in Overview", tab: "overview" }],
} satisfies AppUpdate;
