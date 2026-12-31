// @vitest-environment jsdom
// The eight parts from Colophon's designer (31 December 2026), as a shopper gets them.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cart = vi.hoisted(() => ({ addToCart: vi.fn(() => true) }));
const contact = vi.hoisted(() => ({ submitContactMessage: vi.fn(async (_: any) => {}) }));
vi.mock("../CartContext", () => ({ useCart: () => cart, catalogUnitPrice: (b: any, v?: any) => Number(v?.price ?? b.retailPrice) }));
vi.mock("../features/site/contactMessages", async orig => ({ ...(await orig() as any), submitContactMessage: contact.submitContactMessage }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const Sections: Record<string, any> = await import("./SectionComponents");
const { CurrencyProvider } = await import("../CurrencyContext");
const BOOKS = [
  { id: "b1", slug: "one", title: "Zqx One", retailPrice: 30, stockLevel: 5, status: "published", photos: [{ url: "https://example.com/1.jpg" }] },
  { id: "b2", slug: "two", title: "Zqx Two", retailPrice: 25, stockLevel: 0, status: "published" },
];

let root: Root | null = null;
async function render(type: string, settings: any) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  root = createRoot(el);
  await act(async () => { root!.render(h(CurrencyProvider, null, h(Sections[type], { settings: { __sectionId: "s1", ...settings }, books: BOOKS, enableAnimations: false }))); });
  return el;
}
const type = async (input: Element, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const send = (el: Element) => act(async () => { el.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

beforeEach(() => { cart.addToCart.mockClear(); contact.submitContactMessage.mockClear(); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; window.history.replaceState(null, "", "/"); });

it("keeps a face in the picture: the photo's own crop, filter and zoom are used", async () => {
  const photo = { imageUrl: "https://example.com/p.jpg", imageUrl__focalX: 20, imageUrl__focalY: 10 };
  const crop = async (type: string) => { const el = await render(type, { items: [{ id: "a", name: "Zqx", ...photo }] }); const at = el.querySelector("img")!.style.objectPosition; await act(async () => root!.unmount()); root = null; return at; };
  expect([await crop("TeamSection"), await crop("LookbookSection")]).toEqual(["20% 10%", "20% 10%"]);
});

describe("parts with nothing in them", () => {
  for (const part of ["LookbookSection", "TeamSection", "StockistsSection", "TableSection"]) it(`${part} shows shoppers nothing, and a sample in Studio`, async () => {
    expect((await render(part, { items: [] })).querySelector("section")).toBeNull();
    await act(async () => root?.unmount());
    window.history.replaceState(null, "", "/?preview=true");
    expect((await render(part, { items: [] })).querySelector("section")).not.toBeNull();
  });
  it("a button with no link is not shown to shoppers", async () => {
    const el = await render("BigIntroSection", { title: "Hello", ctaText: "Go", ctaUrl: "", secondText: "About", secondUrl: "/page/about" });
    expect([...el.querySelectorAll("a")].map(a => a.textContent)).toEqual(["About"]);
  });
});

describe("Lookbook", () => {
  it("opens the book's card from its dot, and puts it in the bag", async () => {
    const el = await render("LookbookSection", { items: [{ id: "l1", imageUrl: "https://example.com/a.jpg", productSlug: "one", x: 20, y: 30 }] });
    const dot = el.querySelector<HTMLButtonElement>(".fm-look-dot")!;
    expect(dot.getAttribute("aria-label")).toContain("Zqx One");
    await act(async () => dot.click());
    expect(dot.getAttribute("aria-expanded")).toBe("true");
    const card = document.getElementById(dot.getAttribute("aria-controls")!)!;
    expect(card.textContent).toContain("Zqx One");
    await act(async () => { [...card.querySelectorAll("button")].find(b => /add/i.test(b.textContent || ""))!.click(); });
    expect(cart.addToCart).toHaveBeenCalledTimes(1);
  });
  it("offers no Add to bag for a book that is sold out", async () => {
    const el = await render("LookbookSection", { items: [{ id: "l1", imageUrl: "https://example.com/a.jpg", productSlug: "two" }] });
    await act(async () => el.querySelector<HTMLButtonElement>(".fm-look-dot")!.click());
    const add = [...el.querySelectorAll("button")].find(b => /add/i.test(b.textContent || ""));
    expect(!add || add.disabled).toBe(true);
  });
  it("draws no dot for a book that is gone", async () => {
    const el = await render("LookbookSection", { items: [{ id: "l1", imageUrl: "https://example.com/a.jpg", productSlug: "missing" }] });
    expect(el.querySelector(".fm-look-dot")).toBeNull();
  });
});

describe("Question form", () => {
  const settings = { title: "Send us your project", formName: "Projects", items: [{ id: "q1", label: "What is it about?", kind: "choice", options: "A zine", required: "yes" }] };
  const fill = async (el: Element) => { await type(el.querySelector("[autocomplete=name]")!, "Ana"); await type(el.querySelector("[type=email]")!, "ana@example.com"); };
  it("says which answer is missing and sends nothing", async () => {
    const el = await render("QuestionFormSection", settings);
    await fill(el); await send(el);
    expect(el.querySelector("[role=alert]")).not.toBeNull();
    expect(contact.submitContactMessage).not.toHaveBeenCalled();
  });
  it("sends the answers as one message to Messages", async () => {
    const el = await render("QuestionFormSection", settings);
    await fill(el);
    await act(async () => el.querySelector<HTMLInputElement>("input[type=radio]")!.click());
    await send(el);
    expect(contact.submitContactMessage).toHaveBeenCalledWith(expect.objectContaining({ name: "Ana", email: "ana@example.com", subject: "Projects", message: "What is it about?\nA zine" }));
    expect(el.querySelector("[role=status]")).not.toBeNull();
  });
  it("keeps what was typed when sending fails", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    contact.submitContactMessage.mockRejectedValueOnce(new Error("offline"));
    const el = await render("QuestionFormSection", settings);
    await fill(el);
    await act(async () => el.querySelector<HTMLInputElement>("input[type=radio]")!.click());
    await send(el);
    expect(el.querySelector("[role=alert]")).not.toBeNull();
    expect(el.querySelector<HTMLInputElement>("[type=email]")!.value).toBe("ana@example.com");
    quiet.mockRestore();
  });
  it("sends nothing from Studio", async () => {
    window.history.replaceState(null, "", "/?preview=true");
    const el = await render("QuestionFormSection", { ...settings, items: [] });
    await fill(el); await send(el);
    expect(contact.submitContactMessage).not.toHaveBeenCalled();
  });
});
