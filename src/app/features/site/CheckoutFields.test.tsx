// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AddressField } from "./CheckoutFields";
import { searchAddresses, type AddressSuggestion } from "./addressSuggest";

vi.mock("./addressSuggest", () => ({
  searchAddresses: vi.fn(), newAddressSession: () => "session", resolveAddress: vi.fn(),
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

it.each(["blur", "Escape"])("late suggestions stay dismissed after %s and a province change", async dismissal => {
  vi.useFakeTimers();
  let finish!: (items: AddressSuggestion[]) => void;
  vi.mocked(searchAddresses).mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  function Street({ province }: { province: string }) {
    const [value, setValue] = useState("");
    return <AddressField label="Street" country="Canada" state={province} value={value} onChange={setValue}
      onPick={vi.fn()} listLabel="Suggestions" attribution="" googleAttribution="" />;
  }
  try {
    act(() => root.render(<Street province="" />));
    const input = host.querySelector("input")!;
    act(() => {
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "100 Queen Street West");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { vi.advanceTimersByTime(300); });
    expect(searchAddresses).toHaveBeenCalledOnce();
    act(() => {
      if (dismissal === "blur") input.blur();
      else input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await act(async () => finish([{ label: "100 Queen Street West" } as AddressSuggestion]));
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    act(() => root.render(<Street province="ON" />));
    act(() => { vi.advanceTimersByTime(300); });
    expect(searchAddresses).toHaveBeenCalledOnce();
    expect(host.querySelector('[role="listbox"]')).toBeNull();
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
