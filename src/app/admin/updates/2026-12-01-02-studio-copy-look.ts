import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-copy-look",
  date: "2026-12-01",
  title: "Copy a part's look onto another, and reset a part in one click",
  summary: "Open a part of your shop in Design, such as the newsletter button or a footer column, and a line under its name says how many of its settings you've changed, with Reset part to put it back. Copy look takes a part's colours, type and spacing; open another part and choose Paste look to make it match. Both can be undone. Setting names are shorter now, with any note shown as a quiet line under the name, and size settings no longer read just \"desktop\".",
  links: [
    { label: "Open Design", tab: "design" },
  ],
} satisfies AppUpdate;
