// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { PageBodyEditor } from "./PageBodyEditor";
import { loadQuill } from "../../components/QuillEditor";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const noBox = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) });
(Range.prototype as any).getBoundingClientRect ||= noBox;
(Range.prototype as any).getClientRects ||= () => [];

describe("PageBodyEditor", () => {
  it("supports HTML mode and inserting mailto links via the Email link tool", async () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const root = createRoot(el);
    let current = "<p>Hello</p>";
    const onChange = vi.fn((html: string) => { current = html; });

    await act(async () => {
      root.render(h(PageBodyEditor, { value: current, onChange }));
    });
    await act(async () => { await loadQuill(); });

    const htmlBtn = Array.from(el.querySelectorAll("button")).find((b) => b.textContent?.includes("HTML"))!;
    expect(htmlBtn).toBeTruthy();
    await act(async () => { htmlBtn.click(); });

    const textarea = el.querySelector('textarea[aria-label="Page HTML"]') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();

    const visualBtn = Array.from(el.querySelectorAll("button")).find((b) => b.textContent?.includes("Visual"))!;
    await act(async () => { visualBtn.click(); });

    const mailBtn = Array.from(el.querySelectorAll("button")).find((b) => b.textContent?.includes("Email link"))!;
    expect(mailBtn).toBeTruthy();
    await act(async () => { mailBtn.click(); });

    const emailInput = el.querySelector('input[type="email"]') as HTMLInputElement;
    expect(emailInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(emailInput, "lyricalmyricalbooks@gmail.com");
      emailInput.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const subjectInput = el.querySelector('input[placeholder="Photo submission"]') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(subjectInput, "Photos");
      subjectInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const applyBtn = Array.from(el.querySelectorAll("button")).find((b) => b.textContent?.includes("Apply email link"))!;
    await act(async () => { applyBtn.click(); });

    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls.at(-1)?.[0]).toContain('href="mailto:lyricalmyricalbooks@gmail.com?subject=Photos"');

    // Selecting an existing mailto link and clicking Email link preserves selection and pre-fills email & subject.
    const mailMouseDown = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    mailBtn.dispatchEvent(mailMouseDown);
    expect(mailMouseDown.defaultPrevented).toBe(true);
  });
});
