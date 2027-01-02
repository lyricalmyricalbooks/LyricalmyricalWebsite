import type { ReactNode } from "react";
import { Link } from "react-router";
import { useCurrency } from "../../../../CurrencyContext";
import { cardCreator } from "../../cardCreator";
import { displayPrice } from "../../displayPrice";
import { framingStyle } from "../../photoFraming";
import { gridPhotoSizes, photoSrcSet, smallPhotoUrl } from "../../photoSources";
import { PhotoToneDefs } from "../../PhotoToneDefs";
import { bookSlug } from "../../staffNotes";
import { ALL_BOOKS_PATH } from "../../collectionPath";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";
import { breakableTitle } from "../../titleBreaks";
import { rescueButtonLook } from "./rescuePicks";

/** The row itself, with the way to every book under it. `children` are the words above. */
export default function RescueBooks({ design, picks, children, button = true }: { design: any; picks: any[]; children?: ReactNode; button?: boolean }) {
  const { formatBookPrice } = useCurrency();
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
    {button && <div className="mt-9"><Link to={ALL_BOOKS_PATH} {...rescueButtonLook(design)}>{getCopy(design, "rescueButton")}</Link></div>}
  </div>;
}
