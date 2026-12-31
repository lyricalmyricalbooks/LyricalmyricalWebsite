import type { StudioEditor } from "./StudioEditor";

// The designer's own code is large, so it is asked for the moment the owner is about to open it (the pointer on "Open
// designer", a link that leads there) and comes in beside the draft, not after it. It is kept here rather than in a
// lazy(): React keeps a loading screen up for at least 300 ms, also when what it waits for is already here.
let coming: Promise<typeof StudioEditor> | null = null;

export function fetchDesigner(): Promise<typeof StudioEditor> {
  coming ??= import("./StudioEditor").then(m => m.StudioEditor, error => { coming = null; throw error; });
  return coming;
}
/** The same, when nothing waits for the answer: a failure is met again, and said, when the designer opens. */
export const fetchDesignerSoon = () => { void fetchDesigner().catch(() => {}); };
