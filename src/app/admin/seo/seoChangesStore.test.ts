import { expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ db: {} }));
const runTransaction = vi.fn(async () => { throw new Error("offline"); });
vi.mock("firebase/firestore", () => ({ doc: vi.fn(), getDoc: vi.fn(), runTransaction: () => runTransaction() }));
import { noteWordsQuietly } from "./seoChangesStore";

it("never gets in the way of a save: unreadable words and a failed note only leave a warning", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(() => noteWordsQuietly(() => { throw new Error("odd book"); })).not.toThrow();
  expect(() => noteWordsQuietly(() => ({ key: "book:a", name: "A", words: "A" }))).not.toThrow();
  noteWordsQuietly(() => null);
  await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
  expect(runTransaction).toHaveBeenCalledTimes(1);
});
