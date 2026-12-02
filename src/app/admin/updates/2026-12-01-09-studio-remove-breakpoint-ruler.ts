import type { AppUpdate } from "../appUpdates";

export default {
  id: "studio-remove-breakpoint-ruler",
  date: "2026-12-01",
  title: "Remove breakpoint ruler from the preview canvas",
  summary: "Removed the extra breakpoint width ruler and edge resize handles above the Design Studio preview so the canvas stays clean and relies on the top-bar device switcher.",
  links: [
    { label: "Open Design", tab: "design" },
  ],
} satisfies AppUpdate;
