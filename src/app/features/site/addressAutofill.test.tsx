// @vitest-environment jsdom
// What a browser's saved address does to checkout's boxes (Chrome skips text boxes that already hold a value, and
// fills drop-downs; it sends no typing event).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";

const searchAddresses = vi.hoisted(() => vi.fn(async () => [{ label: "1 Main St, Toronto", street: "1 Main St", city: "Toronto", state: "ON", zip: "", country: "Canada", source: "osm" }]));
vi.mock("./addressSuggest", async original => ({ ...(await original<object>()), searchAddresses }));
import { AddressField } from "./CheckoutFields";
import { CountryField } from "./CountryField";
import { exactCountry } from "./countryPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, host: HTMLElement;
Element.prototype.scrollIntoView = () => {}; // jsdom has none
beforeEach(() => { vi.useFakeTimers(); searchAddresses.mockClear(); host = document.body.appendChild(document.createElement("div")); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
const render = (node: ReactNode) => act(() => root.render(node));
const textBox = () => host.querySelector<HTMLInputElement>("input[role=combobox]")!;
/** Sets the value the way a browser does; no `inputType` is what autofill sends. */
function enter(el: HTMLInputElement | HTMLSelectElement, value: string, inputType?: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(el instanceof HTMLSelectElement ? new Event("change", { bubbles: true }) : new InputEvent("input", { bubbles: true, inputType }));
  });
}
const wait = () => act(() => vi.advanceTimersByTimeAsync(400));
const words = { search: "Search", popular: "Popular", all: "All", none: () => "None" };

it("takes a saved country through the drop-down browsers fill, though a country is already chosen", () => {
  const onChange = vi.fn();
  render(<CountryField value="Canada" onChange={onChange} pinnedCodes={["CA", "US"]} showFlags words={words} />);
  const select = host.querySelector<HTMLSelectElement>('select[autocomplete="country"]')!;
  expect(select.value).toBe("CA");
  expect(select.tabIndex).toBe(-1);
  enter(select, "US");
  expect(onChange).toHaveBeenCalledWith("United States");
});

it("never takes a half-typed country, but takes a filled one under any of its names", () => {
  const onChange = vi.fn();
  render(<CountryField value="Canada" onChange={onChange} pinnedCodes={[]} showFlags={false} words={words} />);
  enter(textBox(), "Niger", "insertCompositionText");
  expect(onChange).not.toHaveBeenCalled();
  enter(textBox(), "United States of America");
  expect(onChange).toHaveBeenCalledWith("United States");
  expect([exactCountry("usa")?.code, exactCountry("ca")?.code, exactCountry("Unit")]).toEqual(["US", "CA", null]);
});

function Street() {
  const [value, setValue] = useState("");
  return <AddressField label="Street" value={value} country="Canada" state="" onChange={setValue} onPick={() => {}} listLabel="Suggestions" attribution="" googleAttribution="" />;
}
it("suggests addresses while the shopper types, not after the browser filled the box", async () => {
  render(<Street />);
  enter(textBox(), "1 Main St");
  await wait();
  expect(searchAddresses).not.toHaveBeenCalled();
  act(() => textBox().focus());
  enter(textBox(), "1 Main Str", "insertText");
  await wait();
  expect(searchAddresses).toHaveBeenCalledOnce();
  expect(host.querySelector("[role=listbox]")).toBeTruthy();
});

it("colours filled boxes itself: the browser forces black text on them, unreadable on a dark page", () => {
  const css = readFileSync(join(process.cwd(), "src/app/features/site/StorefrontThemeStyle.tsx"), "utf8");
  const rule = css.slice(css.indexOf(":-webkit-autofill, "), css.indexOf("transition: background-color 9999s"));
  expect(rule).toContain("-webkit-text-fill-color: ${filledText} !important");
  expect(rule).not.toContain("currentColor");
  expect(css).toContain('d.checkoutFieldText || "var(--co-fg, rgb(var(--fg-rgb)))"');
});
