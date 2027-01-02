import { getCopy } from "../../storeCopy";
import { editionOut, editionsByPrice } from "./editionBoxes";

/** Every edition as a big button with its price (Studio › Book page › Edition choices). */
export function EditionBoxes({ book, selected, onPick, design, showPrice, formatPrice }: {
  book: any; selected: any; onPick: (variant: any) => void; design: any; showPrice: boolean; formatPrice: (n: number) => string;
}) {
  return <div role="group" aria-labelledby="pdp-format-label" className="fm-pdp-editions grid w-full grid-cols-2 gap-2.5">
    {editionsByPrice(book).map((v: any) => {
      const out = editionOut(v) && !v.onBackorder, priced = showPrice && v.price !== null && v.price !== "" && Number.isFinite(Number(v.price));
      return <button key={v.id} type="button" onClick={() => onPick(v)} aria-pressed={selected?.id === v.id} data-soldout={out} className="fm-pdp-chip fm-pdp-edition">
        <span className="fm-pdp-edition-name">{v.name}</span>
        {out ? <span className="fm-pdp-edition-price">{getCopy(design, "pdpEditionSoldOut")}</span>
          : priced && <span className="fm-pdp-edition-price" translate="no">{formatPrice(Number(v.price))}</span>}
      </button>;
    })}
  </div>;
}
