// What a line of the morning note does when its button is pressed; the page and the phone app both draw the button.
import type { NoteItem } from "./assistantApi";
import { answerGoal, askAssistant, planJob } from "./assistantStore";

/** `null`: it only opens the inventory app, which is a link. */
export function noteAction(item: NoteItem, onOpenTab: (tab: string) => void): (() => void) | null {
  const { label, tab, ask, job, goal } = item.action;
  if (goal) return () => void answerGoal(goal);
  if (tab) return () => onOpenTab(tab);
  if (job) return () => void planJob(job, `${label}: ${item.title}`);
  if (ask) return () => void askAssistant(ask);
  return null;
}
