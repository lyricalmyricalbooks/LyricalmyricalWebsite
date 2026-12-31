// The photo beside, above or behind the words of a short page (smallPageLook.ts). CSS: styles/small-pages.css.
import type { ReactNode } from "react";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { smallPagePhoto, type SmallPagePhoto } from "./smallPageLook";

const Picture = ({ photo, sizes, first }: { photo: SmallPagePhoto; sizes: string; first?: boolean }) =>
  <ResponsiveImage src={photo.url} media={photo.media} alt={photo.alt} sizes={sizes} style={{ objectPosition: photo.position }} loading={first ? "eager" : undefined} fetchPriority={first ? "high" : undefined} decoding="async" />;

/** The words of the page, with the photo on one side when the owner chose that; otherwise exactly the words. */
export function BesidePhoto({ design, children }: { design: any; children: ReactNode }) {
  const photo = smallPagePhoto(design);
  if (photo?.place !== "left" && photo?.place !== "right") return <>{children}</>;
  return <div className="fm-beside" data-side={photo.place}>
    <div className="fm-beside-words">{children}</div>
    <div className="fm-beside-photo" data-studio-target="style:smallPages" data-studio-label="Photo on this page"><Picture photo={photo} sizes="(min-width: 900px) 50vw, 100vw" /></div>
  </div>;
}
/** Across the page under the header, whatever the page shows. */
export function TopPhoto({ design }: { design: any }) {
  const photo = smallPagePhoto(design);
  return photo?.place === "top" ? <div className="fm-page-top" data-studio-target="style:smallPages" data-studio-label="Photo on this page"><Picture photo={photo} sizes="100vw" first /></div> : null;
}
/** Filling the missing page behind its words, which sit on a card of the page's own colour. */
export const BehindPhoto = ({ photo }: { photo: SmallPagePhoto }) => <div className="fm-lost-photo" data-studio-target="style:smallPages" data-studio-label="Photo on this page"><Picture photo={photo} sizes="100vw" /></div>;
