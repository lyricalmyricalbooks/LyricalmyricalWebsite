import { describe, expect, it } from "vitest";
import { OTHER, answerOf, formMessage, missingAnswers, questionsOf, tooLong } from "./formBuilder";

const blocks = [
  { id: "a", label: "What is it about?", kind: "choice", options: "A photobook\nA zine\nA zine\n", required: "yes" },
  { id: "b", label: "Which papers?", kind: "choices", options: "Matt\nGloss" },
  { id: "c", label: "Email me news", kind: "tick" },
  { id: "d", label: "Hidden one", hidden: true },
  { id: "e", label: "  " },
  { id: "f", label: "Pick one", kind: "choice", options: "" },
];
const questions = questionsOf(blocks);

describe("a shop's own questions", () => {
  it("leaves out hidden and unnamed ones, and doubled choices", () => {
    expect(questions.map(q => q.id)).toEqual(["a", "b", "c", "f"]);
    expect(questions[0].options).toEqual(["A photobook", "A zine"]);
  });
  it("asks a choice with nothing to choose as a short answer", () => expect(questions[3].kind).toBe("short"));
  it("only asks for an answer where the shop said so, and Other needs words", () => {
    expect(missingAnswers(questions, {}, "Other")).toEqual(["a"]);
    expect(missingAnswers(questions, { a: { value: OTHER } }, "Other")).toEqual(["a"]);
    expect(missingAnswers(questions, { a: { value: OTHER, other: "A poster" } }, "Other")).toEqual([]);
  });
  it("never takes an answer that isn't one of the choices", () => expect(answerOf(questions[0], { value: "Something else" }, "Other")).toBe(""));
  it("writes a message the shop can read, without the blank ones", () => {
    const message = formMessage(questions, { a: { value: "A zine" }, b: { picked: ["Gloss", OTHER], other: "Newsprint" }, c: { value: "yes" } }, "Other", " Thank you ");
    expect(message).toBe("What is it about?\nA zine\n\nWhich papers?\nGloss, Other: Newsprint\n\nEmail me news\nYes\n\nThank you");
  });
  it("knows when a message is longer than Messages can hold", () => { expect(tooLong("a".repeat(5000))).toBe(false); expect(tooLong("a".repeat(5001))).toBe(true); });
});
