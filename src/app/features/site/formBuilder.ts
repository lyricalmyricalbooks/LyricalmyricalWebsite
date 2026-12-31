// Questions the shop writes itself (Question form section). A name and an email come first, because every message needs someone to
// answer; then each block is one question. Every list of choices ends in Other, with a box for the person's own words. The answers are
// written into an ordinary contact message, so Messages, the email to the shop and a privacy request already cover them.
export const QUESTION_KINDS = ["short", "long", "choice", "choices", "tick", "date", "number"] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export type Question = { id: string; label: string; kind: QuestionKind; required: boolean; options: string[]; hint: string };
/** What a person typed or picked: text for most kinds, the picked options for several choices, plus Other's words. */
export type Reply = { value?: string; picked?: string[]; other?: string };

export const OTHER = "__other__";
const MAX_QUESTIONS = 30, MAX_OPTIONS = 30, MAX_MESSAGE = 5000;

/** The section's question blocks as questions; hidden and unnamed ones are left out. */
export function questionsOf(blocks: unknown): Question[] {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b: any) => b && !b.hidden && String(b.label || "").trim())
    .slice(0, MAX_QUESTIONS)
    .map((b: any, i: number) => {
      const options = [...new Set(String(b.options || "").split(/\r?\n/).map(o => o.trim()).filter(Boolean))].slice(0, MAX_OPTIONS);
      let kind = (QUESTION_KINDS as readonly string[]).includes(b.kind) ? b.kind as QuestionKind : "short";
      // A choice question with nothing to choose is asked as a short answer.
      if ((kind === "choice" || kind === "choices") && !options.length) kind = "short";
      return { id: String(b.id || `q${i}`), label: String(b.label).trim().slice(0, 120), kind, required: b.required === "yes", options, hint: String(b.hint || "").trim() };
    });
}

/** One question's answer as the shop reads it ("" when left blank). */
export function answerOf(q: Question, reply: Reply | undefined, otherWord: string): string {
  const other = String(reply?.other || "").trim();
  if (q.kind === "choices") {
    const picked = (reply?.picked || []).filter(p => p !== OTHER && q.options.includes(p));
    if (reply?.picked?.includes(OTHER) && other) picked.push(`${otherWord}: ${other}`);
    return picked.join(", ");
  }
  const value = String(reply?.value || "");
  if (q.kind === "choice") return value === OTHER ? (other ? `${otherWord}: ${other}` : "") : q.options.includes(value) ? value : "";
  if (q.kind === "tick") return value === "yes" ? "Yes" : "";
  return value.trim();
}

/** The ids of required questions left blank (Other picked with no words counts as blank). */
export const missingAnswers = (questions: Question[], replies: Record<string, Reply>, otherWord: string): string[] =>
  questions.filter(q => q.required && !answerOf(q, replies[q.id], otherWord)).map(q => q.id);

/** The message the shop reads: each question with its answer under it, then the person's own words. Blank answers are left out. */
export function formMessage(questions: Question[], replies: Record<string, Reply>, otherWord: string, typed: string): string {
  const lines = questions.map(q => [q.label, answerOf(q, replies[q.id], otherWord)]).filter(([, a]) => a).map(([l, a]) => `${l}\n${a}`);
  return [...lines, typed.trim()].filter(Boolean).join("\n\n");
}

/** A message holds this many letters; a longer one is told so instead of being cut without a word. */
export const tooLong = (message: string) => message.length > MAX_MESSAGE;
