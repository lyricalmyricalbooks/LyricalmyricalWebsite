import { PartPage } from "../../components/PageStack";
import { useSEO } from "../../lib/seo";
import { regionProps } from "./storefrontRegions";
import { Link } from "react-router";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { GlobalSections } from "../../components/sectionRender";
import { resolveSurfaceDesign } from "./surfaceDesign";
import { layerDesign } from "./designModel";
import { StoreChrome } from "./StoreChrome";
import { useMissingRedirect } from "./useMissingRedirect";
import { Suspense, useEffect } from "react";
import { smallPagePhoto, smallPageStyle } from "./smallPageLook";
import { BehindPhoto, BesidePhoto } from "./SmallPagePhoto";
import { ga4PageNotFound } from "../../lib/ga4";
import { RescueBooks, rescueBooks } from "./extras/rescue-books/rescuePicks";
import { contentMaxWidth } from "./headerNav";

export function NotFoundContent({ design, books = [] }: { design: any; books?: any[] }) {
  design = resolveSurfaceDesign(design, "/studio-missing-page");
  const photo = smallPagePhoto(design), behind = photo?.place === "behind" ? photo : null, large = design?.smallPageLayout === "large";
  const title = (className?: string) => <h1 {...regionProps("notFoundHeading")} className={className}>{getCopy(design, "notFoundTitle")}</h1>;
  const words = design?.showNotFoundMessage !== false && <><p {...regionProps("notFoundCode")} className="text-7xl font-bold opacity-40">{getCopy(design, "notFoundCode")}</p>{title()}</>;
  const back = design?.showNotFoundBack !== false && <Link to="/" data-studio-target="copy:Custom pages & 404" data-studio-label="Way back to the shop" className="min-h-11 px-6 py-3 underline">{getCopy(design, "notFoundBack")}</Link>;
  // Style › Custom pages › Books to buy on a missing page: the words give way to a shelf; a page with a layout of its own keeps it.
  const picks = rescueBooks(design, books), shelf = picks.length > 0, plainShelf = shelf && !large && !photo;
  const wide = { maxWidth: contentMaxWidth(layerDesign(design, design?.storefront)) };
  return <main {...regionProps("notFoundPanel")} data-fm-store className={`fm-page flex flex-col items-center gap-6 px-6 ${shelf ? "py-10 md:py-16" : "min-h-screen justify-center"}`} style={{ color: "var(--text-color)", background: "var(--bg-color)", ...smallPageStyle(design) }}>
    <StorefrontThemeStyle design={design} />
    <PartPage design={design} surface="page404" part="notfound" books={books}>
    {plainShelf ? <div className="w-full" style={wide}><Suspense fallback={null}><RescueBooks design={design} picks={picks}>
      {design?.showNotFoundMessage !== false && <div className="mb-8 md:mb-10">
        <h1 {...regionProps("notFoundHeading")} className="text-4xl leading-tight md:text-6xl">{getCopy(design, "rescueTitle")}</h1>
        <p className="mt-3 text-lg" style={{ color: "var(--muted)" }}>{getCopy(design, "rescueLine")}</p></div>}
    </RescueBooks></Suspense></div>
      : large ? <div className="fm-lost">{design?.showNotFoundMessage !== false && title("fm-lost-title")}{back}</div>
      : behind ? <div className="fm-lost" data-photo><BehindPhoto photo={behind} />{(words || back) && <div className="fm-lost-card">{words}{back}</div>}</div>
      : photo ? <div className="fm-beside-out"><BesidePhoto design={design}><div className="fm-beside-centre">{words}{back}</div></BesidePhoto></div>
      : <>{words}{back}</>}
    {shelf && !plainShelf && <div className="w-full" style={wide}><Suspense fallback={null}><RescueBooks design={design} picks={picks} /></Suspense></div>}
    </PartPage>
    <GlobalSections design={design} books={books} />
  </main>;
}
export default function NotFoundPage() {
  const { settings, books } = useSiteData();
  useSEO({ title: getCopy(settings?.design, "notFoundTitle"), noindex: true, notFound: true });
  useMissingRedirect(true);
  // An address no route knows: missing whatever the shop data says, so it counts at once.
  useEffect(() => { ga4PageNotFound(); }, []);
  return <StoreChrome surface="page404"><NotFoundContent design={settings?.design} books={books} /></StoreChrome>;
}
