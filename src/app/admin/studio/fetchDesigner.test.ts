import { expect, it, vi } from "vitest";

const Editor = () => null;
let tries = 0;
vi.mock("./StudioEditor", () => { tries++; if (tries === 1) throw new Error("offline"); return { StudioEditor: Editor }; });

it("asks for the designer once, and again after it could not come", async () => {
  const { fetchDesigner, fetchDesignerSoon } = await import("./fetchDesigner");
  await expect(fetchDesigner()).rejects.toThrow();
  fetchDesignerSoon();
  const [a, b] = await Promise.all([fetchDesigner(), fetchDesigner()]);
  expect(a).toBe(Editor);
  expect(b).toBe(Editor);
  expect(tries).toBe(2);
});
