import { PartPage } from "../../components/PageStack";
import { useSEO } from "../../lib/seo";
import { regionProps } from "./storefrontRegions";
import { Link } from "react-router";
import { getCopy } from "./storeCopy";
import { useSiteData } from "./useSiteData";
import { StorefrontThemeStyle } from "./StorefrontThemeStyle";
import { GlobalSections } from "../../components/sectionRender";
import { resolveSurfaceDesign } from "./surfaceDesign";
import { StoreChrome } from "./StoreChrome";
import { useMissingRedirect } from "./useMissingRedirect";
import { useEffect } from "react";
import { smallPagePhoto, smallPageStyle } from "./smallPageLook";
import { BehindPhoto, BesidePhoto } from "./SmallPagePhoto";
import { ga4PageNotFound } from "../../lib/ga4";

export function NotFoundContent({ design, books = [] }: { design: any; books?: any[] }) {
  design = resolveSurfaceDesign(design, "/studio-missing-page");
  const photo = smallPagePhoto(design), behind = photo?.place === "behind" ? photo : null, large = design?.smallPageLayout === "large";
  const title = (className?: string) => <h1 {...regionProps("notFoundHeading")} className={className}>{getCopy(design, "notFoundTitle")}</h1>;
  const words = design?.showNotFoundMessage !== false && <><p {...regionProps("notFoundCode")} className="text-7xl font-bold opacity-40">{getCopy(design, "notFoundCode")}</p>{title()}</>;
  const back = design?.showNotFoundBack !== false && <Link to="/" data-studio-target="copy:Custom pages & 404" data-studio-label="Way back to the shop" className="min-h-11 px-6 py-3 underline">{getCopy(design, "notFoundBack")}</Link>;
  return <main {...regionProps("notFoundPanel")} data-fm-store className="fm-page min-h-screen flex flex-col items-center justify-center gap-6 px-6" style={{ color: "var(--text-color)", background: "var(--bg-color)", ...smallPageStyle(design) }}>
    <StorefrontThemeStyle design={design} />
    <PartPage design={design} surface="page404" part="notfound" books={books}>
    {large ? <div className="fm-lost">{design?.showNotFoundMessage !== false && title("fm-lost-title")}{back}</div>
      : behind ? <div className="fm-lost" data-photo><BehindPhoto photo={behind} />{(words || back) && <div className="fm-lost-card">{words}{back}</div>}</div>
      : photo ? <div className="fm-beside-out"><BesidePhoto design={design}><div className="fm-beside-centre">{words}{back}</div></BesidePhoto></div>
      : <>{words}{back}</>}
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
