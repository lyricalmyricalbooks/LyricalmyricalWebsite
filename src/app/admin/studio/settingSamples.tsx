// While "Sold out", the tags or a countdown is being styled, the page shows one of the shop's own books that way (31 December
// 2026; first built for the Colophon designer): nothing may be sold out today. The strip on top of the settings says so and
// can put the real book back. The page makes the samples (features/site/previewSample.ts); shoppers never see them.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { ProductSample } from "../../features/site/productSamples";

/** `on`: whether it is seen on the shop's cards, on a book's own page, or in the bag. */
export type SampleChoice = { sample: ProductSample; on: "cards" | "book" | "bag"; says: string; /** Its name where there are several. */ label?: string; /** The switch it belongs to: turning that on brings it up. */ of?: string };
const card = (sample: ProductSample, says: string): SampleChoice[] => [{ sample, on: "cards", says }];
const book = (sample: ProductSample, says: string, label?: string): SampleChoice[] => [{ sample, on: "book", says, label }];

const EXTRAS = book("addOns", "This book has no extras, so these are made up.", "Extras"), GIFT = book("giftCard", "Only gift cards have this, so this book looks like one.", "Gift card");
const GONE = book("soldOut", "Only sold-out books have this, so this one looks sold out.");
// A book sold in formats shows its own, one of them sold out; one that comes one way gets made-up ones.
const FORMATS = [...book("choiceGone", "The last format looks sold out."), ...book("choices", "This book comes one way only, so these formats are made up.")];

/** By a setting or word that is only seen in one state: the first rule that knows one of the keys. */
const RULES: [RegExp, SampleChoice[]][] = [
  [/^(cartDrawer(ShowEmpty|Empty)|cartEmpty)/, [{ sample: "emptyBag", on: "bag", says: "The bag is shown empty." }]],
  [/^(showSoldOutBadge|soldOutBadge|soldOutPhoto|soldOutLabel)/, card("soldOut", "Your first book looks sold out.")],
  [/^(badgeBg|showNewBadge|showPreorderBadge|showComingSoonBadge)/, card("tags", "Your first books wear the tags that are on.")],
  [/^(showSaleBadge|cardPriceOldColor)/, card("sale", "Your first book looks like it is on sale.")],
  [/^pdpAlert/, GONE],
  [/^showPdp(Sale|Release)Countdown/, [
    { sample: "sale", on: "book", label: "Sale", of: "showPdpSaleCountdown", says: "This book looks like its sale ends tomorrow." },
    { sample: "preorder", on: "book", label: "Pre-order", of: "showPdpReleaseCountdown", says: "This book looks like it is out in two days." },
    { sample: "soon", on: "book", label: "Coming soon", of: "showComingSoonSignup", says: "This book looks like it is coming next month." },
  ]],
  [/^showComingSoonSignup/, book("soon", "This book looks like it is coming next month.")],
  [/^pdpStockColor/, book("lowStock", "This book looks nearly gone.")],
  [/^pdpChip/, FORMATS],
  [/^pdpField/, [...EXTRAS, ...GIFT]],
];
export const samplesForKeys = (keys: string[]): SampleChoice[] | undefined =>
  RULES.find(([of]) => keys.some(k => of.test(k)))?.[1] || (keys.length && keys.every(k => k === "lowStockProductThreshold") ? book("lowStock", "This book looks nearly gone.") : undefined);

/** Pieces of the book page (bookPanel.ts) that only some books have: the sample is there for the whole piece. */
export const PIECE_SAMPLES: Record<string, SampleChoice[]> = {
  formats: FORMATS, addOns: EXTRAS, giftCard: GIFT, backInStock: GONE, boxSet: book("boxSet", "Only sets have this, so this book looks like one."),
};

/** Given by the editor: puts a sample on the page (null = the real books), whether this page can show it, and whether a switch is on. */
export const SampleOnPage = createContext<{ show: (sample: ProductSample | null) => void; fits: (choice: SampleChoice) => boolean; isOn: (key: string) => boolean; /** Leads to the page it is seen on; undefined while on it. */ away: (on: SampleChoice["on"]) => (() => void) | undefined; hidden: boolean; onHidden: (hidden: boolean) => void } | null>(null);

/** The strip itself. The sample is on the page for as long as the strip is. */
export function SampleNote({ choices: all }: { choices: SampleChoice[] }) {
  const page = useContext(SampleOnPage);
  const choices = all.filter(c => page?.fits(c));
  const [picked, setPicked] = useState(all[0].sample);
  const now = choices.find(c => c.sample === picked) || choices[0] || all[0];
  const switches = all.map(c => (c.of && page?.isOn(c.of) ? c.sample : "")).join("|"), were = useRef(switches);
  useEffect(() => {
    const before = were.current.split("|"), turnedOn = switches.split("|").find((s, i) => s && !before[i]);
    were.current = switches;
    if (turnedOn) setPicked(turnedOn as ProductSample);
  }, [switches]);
  const fits = choices.length > 0, on = fits && !page!.hidden, show = page?.show;
  useEffect(() => {
    if (!on || !show) return;
    show(now.sample);
    return () => show(null);
  }, [on, now.sample, show]);
  if (!page) return null;
  const away = fits ? undefined : page.away(all[0].on);
  if (away) return <div className="studio-sample" data-studio-sample="away">
    <div className="studio-sample-line">
      <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />
      <p>{all[0].on === "cards" ? "You see this on the shop page." : "You see this on a book’s page."}</p>
      <button type="button" onClick={away}>Show it</button>
    </div>
  </div>;
  if (!fits) return null;
  return <div className="studio-sample" data-studio-sample={on ? now.sample : "off"}>
    <div className="studio-sample-line">
      {on ? <Eye size={17} strokeWidth={1.75} aria-hidden="true" /> : <EyeOff size={17} strokeWidth={1.75} aria-hidden="true" />}
      <p role="status">{on ? <><strong>{now.says}</strong> Only you see this.</> : "The page shows your real books."}</p>
      <button type="button" onClick={() => page.onHidden(on)}>{on ? "Hide" : "Show example"}</button>
    </div>
    {on && choices.length > 1 && <div className="studio-segments" role="group" aria-label="Example on the page">
      {choices.map(c => <button key={c.sample} type="button" aria-pressed={c.sample === now.sample} onClick={() => setPicked(c.sample)}>{c.label}</button>)}
    </div>}
  </div>;
}
