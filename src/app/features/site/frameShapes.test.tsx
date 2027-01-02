// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.resetModules());

describe("headers and footers downloaded only when picked", () => {
  const show = async (wanted: boolean, before?: any) => {
    const { loadFrameShapes, useFrameShape } = await import("./frameShapes");
    if (before) await loadFrameShapes(before);
    const seen: boolean[] = [];
    const Probe = () => { seen.push(useFrameShape("footer", wanted)); return null; };
    const root = createRoot(document.createElement("div"));
    await act(async () => root.render(h(Probe)));
    if (wanted) await vi.waitFor(() => expect(seen.at(-1)).toBe(true));
    await act(async () => root.unmount());
    return seen;
  };
  it("asks for nothing while the footer is the one the shop had", async () => expect(await show(false)).toEqual([false]));
  it("is there on the first draw when it came with the shop's data", async () => expect((await show(true, { footerDesign: "boxes" }))[0]).toBe(true));
  it("reads the design the way the shop does, with the storefront's own settings on top", async () => expect((await show(true, { storefront: { footerDesign: "ticket" } }))[0]).toBe(true));
  it("arrives by itself when the owner picks one in Studio", async () => expect((await show(true))[0]).toBe(false));
  it("has a part's finishing touches there on the first draw too, and only when one is used", async () => {
    const { designUses, usesTouch } = await import("../../components/touchKeys");
    const design = (settings: any) => ({ primaryColor: "#000", "page:about": { sections: [{ id: "a", type: "BigIntroSection", settings }] } });
    expect(designUses(design({ title: "Hello" }), usesTouch)).toBe(false);
    expect(designUses(design({ edgeShape: "wave" }), usesTouch)).toBe(true);
    const { finishing, loadFrameShapes } = await import("./frameShapes");
    await loadFrameShapes(design({ title: "Hello" })); expect(finishing()).toBeUndefined();
    await loadFrameShapes(design({ edgeShape: "wave" })); expect(finishing()!.finishingCss("a", "BigIntroSection", { edgeShape: "wave" })).toContain("mask");
  });
});
