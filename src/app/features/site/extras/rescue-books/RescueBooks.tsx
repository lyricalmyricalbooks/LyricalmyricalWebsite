import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { useCurrency } from "../../../../CurrencyContext";
import { quickAddChoice } from "../../buyable";
import { cardCreator } from "../../cardCreator";
import { displayPrice } from "../../displayPrice";
import { emptyBagPicks } from "../../emptyBagPicks";
import { isLiveBook } from "../../liveBook";
import { framingStyle } from "../../photoFraming";
import { gridPhotoSizes, photoSrcSet, smallPhotoUrl } from "../../photoSources";
import { PhotoToneDefs } from "../../PhotoToneDefs";
import { bookSlug } from "../../staffNotes";
import { ALL_BOOKS_PATH } from "../../collectionPath";
import { getCopy } from "../../storeCopy";
import { accessibleText } from "../../colorSchemes";
import { regionProps, regionVisible } from "../../storefrontRegions";
import { breakableTitle } from "../../titleBreaks";

/** Up to four books that can be bought right now, or none while the switch is off. */
export const rescueBooks = (design: any, books: any[] = []): any[] =>
  design?.showRescueBooks === true && regionVisible(design, "rescueBooks")
    ? emptyBagPicks(books.filter(b => b.status === "published" && isLiveBook(b) && b.photos?.[0]?.url && quickAddChoice(b).inStock), 4) : [];

/** The row itself, with the way to every book under it. `children` are the words above. */
export function RescueBooks({ design, picks, children }: { design: any; picks: any[]; children?: ReactNode }) {
  const { formatBookPrice } = useCurrency();
  const bg = design?.buttonColor || design?.primaryColor || "var(--accent)";
  return <div {...regionProps("rescueBooks")} data-ga-list="Rescue books" className="fm-rescue w-full">
    {children}
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-4 md:gap-6">
      {picks.map(book => {
        const photo = book.photos[0], by = cardCreator(book);
        return <article key={book.id} className="fm-card group min-w-0">
          <Link to={`/books/${bookSlug(book)}`} className="block">
            <div className="relative fm-surface mb-3 aspect-square overflow-hidden">
              <img loading="lazy" decoding="async" src={smallPhotoUrl(photo)} {...photoSrcSet(photo, gridPhotoSizes([{ from: 0, cols: 2 }, { from: 768, cols: 4 }], { photo, frame: "1 / 1", cover: true }))}
                alt="" className="h-full w-full object-cover" style={framingStyle(photo)} />
              <PhotoToneDefs photo={photo} />
            </div>
            <h2 className="fm-card-title leading-tight">{breakableTitle(book.title)}</h2>
            {by && <p className="fm-card-by mt-1 text-sm" style={{ color: "var(--muted)" }}>{by}</p>}
            {displayPrice(book) > 0 && <p className="fm-card-price-wrap fm-card-price mt-1">{formatBookPrice(book)}</p>}
          </Link>
        </article>;
      })}
    </div>
    <Link to={ALL_BOOKS_PATH} className="fm-rescue-all custom-btn mt-9 inline-flex min-h-[52px] items-center px-7 py-3 text-sm font-bold"
      style={{ "--btn-bg": bg, "--btn-text": accessibleText(design?.buttonTextColor || "var(--on-accent)", bg), borderRadius: Number(design?.buttonRadius) || 0, textTransform: (design?.buttonUppercase ?? true) ? "uppercase" : undefined } as CSSProperties}>{getCopy(design, "rescueButton")}</Link>
  </div>;
}
