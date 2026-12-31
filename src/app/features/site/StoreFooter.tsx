import { Fragment, type CSSProperties } from "react";
import { Link } from "react-router";
import { Mail } from "lucide-react";
import { socialLinks as accountsOf } from "./socialLinks";
import { POLICY_KEYS, policySlug, policyTitle } from "./policyPages";
import { contentMaxWidth } from "./headerNav";
import { getCopy, shopCopyFallback } from "./storeCopy";
import { resolveFooterBadges } from "./paymentBadges";
import { PAYMENT_ICONS } from "./paymentIcons";
import { regionProps } from "./storefrontRegions";
import { GroupedFooterNavigation } from "../../components/GroupedFooterNavigation";
import { FooterMenu } from "../../components/StoreMenu";
import { wordmarkSecondaryStyle } from "../../components/LogoMark";
import { footerBigName, footerDesign, footerDesignCss, footerIconSize, footerLinksAlign, footerPhoto, footerPhotoCss, footerSignup, footerSignupLarge, footerStyleCss, inkedFooter } from "./footerStyle";
import { footerItems, footerLinkGroups, namedGroups, pageInFooter } from "./footerNavigation";
import { FOOTER_PLACES_CSS, FOOTER_SPOTS, footerPlaced, footerSpot, type BarPiece, type FooterSpot } from "./footerPlaces";
import { FooterGiantName, FooterHours, footerHoursOn } from "./FooterPieces";
import { FooterShapes, useFrameShape } from "./frameShapes";
import { footerShape, footerShapeVars, pictureRight } from "./footerShapes";
import { NewsletterBox } from "./NewsletterBox";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { responsiveSource } from "./mediaRef";
import { elementScheme } from "./colorSchemes";
import { BackToTop } from "./extras/footer-back-to-top/BackToTop";
import { FooterCurrency, footerCurrencyOn } from "./extras/footer-currency/FooterCurrency";

const SOCIAL_COPY: Record<string, { link: string; aria: string }> = {
  instagram: { link: "footerLinkInstagram", aria: "footerInstagramAria" }, facebook: { link: "footerLinkFacebook", aria: "footerFacebookAria" },
  twitter: { link: "footerLinkTwitter", aria: "footerTwitterAria" }, tiktok: { link: "footerLinkTiktok", aria: "footerTiktokAria" },
};

// ──────────────────────────────
// The one storefront footer (Studio 2.0 · 2.1): home, catalog, collections, product, custom pages,
// wishlist, account, tracking and 404. Checkout keeps its own short policy row.
// ──────────────────────────────
export function StoreFooter({ settings, pages }: { settings: any; pages: any[] }) {
  const navPages = (pages || []).filter(pageInFooter);
  const rawDesign = settings?.design || {};
  const d = rawDesign;
  // Theme settings › Footer & social links: never configured → the house default; cleared on purpose in Studio → hidden.
  const socialLinks = d.showSocialInFooter !== false ? accountsOf(d) : [];
  const iconSize = footerIconSize(d);
  const socialIcons = socialLinks.map(({ key, Icon, url }) => (
    <a key={key} href={url} target="_blank" rel="noopener noreferrer" aria-label={getCopy(d, SOCIAL_COPY[key].aria)}
      className="fm-footer-icon fm-footer-icon-box text-white/55 hover:text-white transition-colors">
      <Icon size={iconSize} aria-hidden="true" />
    </a>
  ));
  const grouped = d.footerNavigationLayout !== "columns";
  const policyKeys = d.hideFooterPolicies === true ? [] : POLICY_KEYS.filter(k => (settings?.policies as any)?.[k]?.trim());
  const fourCol = d?.footerLayout === "4col";
  // "Multi-column footer" off → the columns stack into one.
  const multiColumn = d?.footerColumns !== false;
  // Typography › Logo wordmark font, like the header's logo (LogoMark); empty = the heading font.
  const wordmarkFontFamily = (d?.wordmarkFont || d?.headingFont) ? `'${d.wordmarkFont || d.headingFont}', serif` : undefined;
  // Footer logo picture: "image" (instead of the name) or "both" (above it); empty = the name only, as before.
  const footerLogoMode: string = d.footerLogo === "image" || d.footerLogo === "both" ? d.footerLogo : "";
  const footerLogoSrc: string = footerLogoMode ? String(d.footerLogoUrl || d.logoUrl || "").trim() : "";
  const logo = responsiveSource(footerLogoSrc, d.footerLogoUrl ? d.footerLogoUrl__media : d.logoUrl__media);
  const footerLogoWidth = Math.min(320, Math.max(40, Number(d.footerLogoWidth) || 120));
  const logoPicture = (className: string) => (
    <img
      loading="lazy"
      src={footerLogoSrc}
      srcSet={logo?.srcSet}
      sizes={logo ? `${footerLogoWidth}px` : undefined}
      width={logo?.width}
      height={logo?.height}
      alt={getCopy(d, "logoAlt")}
      decoding="async"
      className={className || undefined}
      style={{ width: footerLogoWidth, maxWidth: "100%" }}
    />
  );
  const linksAlign = footerLinksAlign(d);
  // Studio › Parts › Footer: the layout, and the links in as many groups as the owner names (or the three automatic ones).
  const design = footerDesign(d), shape = footerShape(d), shapeHere = useFrameShape("footer", Boolean(shape));
  const groups = grouped || shape || namedGroups(d) ? footerLinkGroups(settings, pages) : [];
  const hours = footerHoursOn(d);
  const columns = groups.length + (hours ? 1 : 0);
  const groupedGrid = columns > 3 && linksAlign !== "start" ? "md:grid-cols-[minmax(14rem,1fr)_minmax(0,auto)]" : linksAlign === "spread" ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
    : linksAlign === "start" ? "md:grid-cols-[auto_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1fr)_auto]";
  // Spread across the width: one column per link group (Collections makes three).
  const groupsLayout = linksAlign === "spread" ? `grid grid-cols-2 ${columns > 3 ? "md:grid-cols-4" : columns > 2 ? "md:grid-cols-3" : ""}`
    : `grid grid-cols-2 sm:flex sm:flex-wrap ${linksAlign === "start" ? "md:justify-self-start" : "md:justify-self-end"}`;
  const email = settings?.info?.email || "lyricalmyricalbooks@gmail.com";
  const footerAbout: string = String((settings?.design?.copy?.footerAbout != null ? getCopy(settings?.design, "footerAbout") : shopCopyFallback(settings, "footerAbout") || getCopy(settings?.design, "footerAbout")) ?? "");
  const footerLocation: string = String(getCopy(d, "footerLocation") ?? "");
  const badges = d?.showPaymentBadges !== false ? resolveFooterBadges(d, settings) : [];
  // The newsletter sign-up where the name and words sit: in the layouts with a place for it, or in any other when it is switched on.
  const signupHere = footerSignup(d);
  const showNameWords = d.hideFooterBrand !== true;
  // The email under the name (Contact first already shows it large, and the address with it).
  const contactLine = d.footerShowEmail === true && design !== "contact";
  const showLocation = grouped && design !== "contact" && d.showFooterLocation !== false && (showNameWords || Boolean(footerLocation.trim()));
  const socialInBrand = d.footerSocialPlace === "brand";
  const socialHere = socialInBrand && socialIcons.length > 0;
  const showBrand = signupHere || showNameWords || showLocation || contactLine || socialHere;
  const shopName = d?.wordmarkStyle === "two-part" ? `${d.wordmarkPrimary ?? "Lyricalmyrical"} ${d.wordmarkSecondary ?? "Books"}`.trim() : String(getCopy(d, "footerWordmark") ?? "").trim();
  const bigName = <FooterGiantName design={d} name={shopName} style={{ fontFamily: wordmarkFontFamily }} />;
  // The rising dots make the footer one sheet of ink; the other layouts take that ink as the footer's own colours.
  const look = inkedFooter(d);
  const photo = footerPhoto(d), photoInside = shape === "tiles" || shape === "picture";
  const ownBg = elementScheme(d, "footer") ? "" : String(look.footerBg || "");
  // The bottom bar's pieces, each drawn once: in the ordinary bar, or where the owner put them (footerPlaces.ts).
  const smallPrint = (
    <p className={`fm-footer-copy ${footerSignupLarge(d) ? "" : "text-[11px]"} tracking-wider text-white/75 uppercase`}>
      <span data-studio-copy="footerCopyright">{getCopy(settings?.design, "footerCopyright")}</span>
    </p>
  );
  const payIcons = badges.length > 0 && (
    <div className="fm-footer-pay-icons flex items-center gap-4 text-white/55 select-none" data-studio-target="style:paymentIcons|style:footer" data-studio-label="Payment icons">
      {badges.map((badgeId: string) => {
        const icon = PAYMENT_ICONS[badgeId];
        if (!icon) return null;
        return (
          <div key={badgeId} className="fm-footer-pay-icon opacity-30 hover:opacity-100 transition-opacity duration-300">
            {icon}
          </div>
        );
      })}
    </div>
  );
  const accountIcons = (
    <div className="flex items-center gap-2.5">
      {(!socialInBrand || shape) && socialIcons}
      <a
        href={`mailto:${email}`}
        aria-label={getCopy(d, "footerEmailAria")}
        className="fm-footer-icon fm-footer-icon-box text-white/55 hover:text-white transition-colors"
      >
        <Mail size={iconSize} aria-hidden="true" />
      </a>
    </div>
  );
  // Style › Footer & social links › Show “Admin” link; words in Text & labels › Footer.
  const adminLink = d.showFooterAdminLink !== false && (
    <Link to="/admin" rel="nofollow" {...regionProps("footerAdmin")} data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer admin link"
      className="fm-footer-icon text-[11px] uppercase tracking-[0.2em] text-white/75 hover:text-white transition-colors">
      <span data-studio-copy="footerAdmin">{getCopy(d, "footerAdmin")}</span>
    </Link>
  );
  const currency = footerCurrencyOn(d) && <FooterCurrency design={d} />;
  const placed = footerPlaced(d) && !shape;
  const spot = (at: FooterSpot) => {
    const here = (id: BarPiece) => footerSpot(d, id) === at;
    const pieces = [here("small") && <Fragment key="small">{smallPrint}</Fragment>, here("currency") && currency && <Fragment key="currency">{currency}</Fragment>,
      here("payment") && payIcons && <Fragment key="payment">{payIcons}</Fragment>, here("social") && <Fragment key="social">{accountIcons}</Fragment>, at === "right" && adminLink && <Fragment key="admin">{adminLink}</Fragment>].filter(Boolean);
    return pieces.length > 0 && <div key={at} className="fm-footer-spot" data-footer-spot={at}>{pieces}</div>;
  };
  return (
    <footer {...regionProps("footerPanel")} data-fm-footer=""
      data-studio-target="style:footer|style:catalogElements|copy:Footer" data-studio-label="Footer"
      data-footer-design={design || undefined}
      data-footer-shape={shape || undefined}
      data-footer-side={pictureRight(d) ? "right" : undefined}
      data-footer-signup={signupHere && design !== "card" ? "" : undefined}
      data-footer-photo={photo && !photoInside ? "" : undefined}
      className="border-t-2 border-white/30 bg-black/40"
      style={{ ...(elementScheme(d, "footer") ? { backgroundColor: "var(--bg-color)", color: "var(--text-color)" } : ownBg ? { backgroundColor: ownBg } : {}), ...(shape ? footerShapeVars(look) : {}), ...(photo ? { "--fm-footer-shade": ownBg || "var(--bg-color)" } as CSSProperties : {}) }}
    >
      <style>{footerStyleCss(d) + footerDesignCss(look) + (photo && !photoInside ? footerPhotoCss(photo.shade) : "") + (placed ? FOOTER_PLACES_CSS : "")}</style>
      {/* Style › Footer › Photo behind the footer: decoration, under a shade of the footer's own colour. */}
      {photo && !photoInside && <div className="fm-footer-photo" data-studio-target="style:footer" data-studio-label="Footer photo"><ResponsiveImage src={photo.url} media={d.footerPhotoUrl__media} alt="" loading="lazy" decoding="async" sizes="100vw" /></div>}
      {/* One padded column: the top band, legal row and bottom bar share the same left/right edge, and the
          divider lines start and end exactly where the text does. */}
      {shape ? shapeHere && <FooterShapes shape={shape} design={look} groups={groups} photo={photo} name={showNameWords ? shopName : ""} logo={showNameWords && footerLogoSrc && logoPicture("")} both={footerLogoMode === "both"}
        nameStyle={{ fontFamily: wordmarkFontFamily, ...(d.wordmarkWeight ? { fontWeight: d.wordmarkWeight } : {}) }}
        about={showNameWords ? footerAbout.trim() : ""} place={d.showFooterLocation !== false ? footerLocation.trim() : ""} email={d.footerShowEmail === true ? email : ""} contact={email}
        signup={signupHere && <NewsletterBox design={d} inFooter footerLook />} hours={hours && <FooterHours design={d} headingClass="fm-footer-heading" />}
        laws={policyKeys.length > 0 && <div {...regionProps("footerLegal")} className="fm-fx-laws" data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer legal links">
          {policyKeys.map(k => <Link key={k} to={"/page/" + policySlug(k)}>{policyTitle(d, k)}</Link>)}</div>}
        smallPrint={smallPrint} bits={<>{accountIcons}{payIcons}{currency}{adminLink}</>} />
      : <div style={{ maxWidth: contentMaxWidth(d) }} className="mx-auto px-6">
      {/* Contact first: the shop's email and where to find it, large, before the links. */}
      {design === "contact" && (
        <div className="fm-footer-contact fm-footer-text text-white" data-two={d.showFooterLocation !== false && footerLocation.trim() ? "" : undefined} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer contact">
          <div className="min-w-0">
            <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.2em]"><span data-studio-copy="footerLinkContact">{getCopy(d, "footerLinkContact")}</span></p>
            <p className="fm-footer-contact-big"><a href={`mailto:${email}`}>{email.split("@")[0]}@<wbr />{email.split("@").slice(1).join("@")}</a></p>
          </div>
          {d.showFooterLocation !== false && footerLocation.trim() && <p className="fm-footer-contact-big"><span data-studio-copy="footerLocation">{footerLocation}</span></p>}
        </div>
      )}
      <div className={`fm-footer-main fm-footer-text grid grid-cols-1 ${!multiColumn || (grouped && (!showBrand || !columns)) ? "" : grouped ? groupedGrid : fourCol ? "md:grid-cols-4" : "md:grid-cols-3"} gap-10 md:gap-x-16 text-[11px] text-white/70`}>
        {/* Col 1: Brand */}
        {showBrand && <div {...regionProps("footerBrand")} className="fm-footer-brand space-y-4 min-w-0 max-w-sm" data-studio-target="copy:Footer|style:logo|style:catalogElements" data-studio-label="Footer brand">
          {/* Style › Footer › Footer logo: a picture instead of (or above) the shop name; blank picture = the header logo */}
          {footerLogoSrc && showNameWords && !signupHere && logoPicture("block h-auto object-contain")}
          {signupHere ? <NewsletterBox design={d} inFooter footerLook={design !== "card"} /> : showNameWords && <>
          {footerLogoSrc && footerLogoMode === "image" ? null : d?.wordmarkStyle === "two-part" ? (
            <p className="fm-footer-name text-white text-xl" style={{ fontFamily: wordmarkFontFamily, fontWeight: d?.wordmarkWeight ?? 600, letterSpacing: "-0.01em" }}>
              <span data-studio-style-text="wordmarkPrimary">{d.wordmarkPrimary ?? "Lyricalmyrical"}</span> <span data-studio-style-text="wordmarkSecondary" style={wordmarkSecondaryStyle(d)}>{d.wordmarkSecondary ?? "Books"}</span>
            </p>
          ) : (
            <p className="fm-footer-name text-white font-bold tracking-widest text-xs"><span data-studio-copy="footerWordmark">{getCopy(settings?.design, "footerWordmark")}</span></p>
          )}
          {/* A blank line is hidden (data-empty) so it can't push a centred logo off centre. */}
          <p className="leading-relaxed max-w-xs" data-empty={footerAbout.trim() ? undefined : ""}>
            <span data-studio-copy="footerAbout">{footerAbout}</span>
          </p>
          </>}
          {showLocation && <p data-keep={contactLine ? "" : undefined} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer location" data-empty={footerLocation.trim() ? undefined : ""}><span data-studio-copy="footerLocation">{footerLocation}</span></p>}
          {contactLine && <p data-keep="" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer contact"><a href={`mailto:${email}`} className="hover:text-white transition-colors break-words">{email}</a></p>}
          {socialHere && <div className="fm-footer-social flex flex-wrap items-center gap-2.5" data-studio-target="style:footer" data-studio-label="Social media icons">{socialIcons}</div>}
        </div>}

        {grouped ? columns > 0 && <div {...regionProps("footerLinks")} data-studio-target="menus:footer|copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer link groups"
          className={`fm-footer-groups min-w-0 gap-y-0 sm:gap-y-10 ${groupsLayout}`}>
          <GroupedFooterNavigation groups={groups} />
          {hours && <FooterHours design={d} headingClass="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.2em] mb-5" />}
        </div> : <>
        {/* Col 2: Navigation */}
        {namedGroups(d) ? groups.length > 0 && <div className="space-y-8" data-studio-target="menus:footer|copy:Footer|pages" data-studio-label="Footer links">
          {groups.map(g => <div key={g.id} className="space-y-3">
            <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.25em] mb-4"><span data-studio-copy={g.copyKey}>{g.heading}</span></p>
            <FooterMenu items={g.items} copyKeys={g.copyKeys} />
          </div>)}
        </div> : d.hideFooterLinks !== true && <div className="space-y-3" data-studio-target="menus:footer|copy:Footer|pages" data-studio-label="Footer links">
          <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.25em] mb-4"><span data-studio-copy="footerNavHeading">{getCopy(settings?.design, "footerNavHeading")}</span></p>
          {settings?.design?.menus?.footer?.length > 0 ? (
            <FooterMenu items={footerItems(settings, navPages)} copyKeys={{ "footer-trade": "footerLinkTrade" }} />
          ) : (
            <>
              <Link to="/" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkShop">{getCopy(settings?.design, "footerLinkShop")}</span></Link>
              {d.showFooterArtists !== false && <Link to="/artists" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkArtists">{getCopy(settings?.design, "footerLinkArtists")}</span></Link>}
              <Link to="/track" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkTrack">{getCopy(settings?.design, "footerLinkTrack")}</span></Link>
              {d.showFooterBookshops !== false && <Link to="/trade" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkTrade">{getCopy(settings?.design, "footerLinkTrade")}</span></Link>}
              {navPages.map(page => (
                <Link
                  key={page.id}
                  to={`/page/${page.slug}`}
                  className="block hover:text-white transition-colors"
                >
                  {page.title}
                </Link>
              ))}
              {socialLinks.map(({ key, url }) => <a key={key} href={url} target="_blank" rel="noopener noreferrer" className="block hover:text-white transition-colors"><span data-studio-copy={SOCIAL_COPY[key].link}>{getCopy(d, SOCIAL_COPY[key].link)}</span></a>)}
              <a
                href={`mailto:${settings?.info?.email || "lyricalmyricalbooks@gmail.com"}`}
                className="block hover:text-white transition-colors"
              >
                <span data-studio-copy="footerLinkContact">{getCopy(settings?.design, "footerLinkContact")}</span>
              </a>
            </>
          )}
        </div>}

        {/* Col 3: Policies / Info */}
        <div className="space-y-3" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer legal & location">
          {d.showFooterLegalHeading !== false && d.hideFooterPolicies !== true && <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.25em] mb-4"><span data-studio-copy="footerLegalHeading">{getCopy(settings?.design, "footerLegalHeading")}</span></p>}
          {policyKeys.map((k) => (
            <p key={k}><Link to={`/page/${policySlug(k)}`} className="hover:text-white transition-colors">{policyTitle(settings?.design, k)}</Link></p>
          ))}
          {!fourCol && d.showFooterLocation !== false && <p className="mt-6"><span data-studio-copy="footerLocation">{getCopy(settings?.design, "footerLocation")}</span></p>}
          {hours && <div className="pt-4"><FooterHours design={d} headingClass="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.25em] mb-4" /></div>}
        </div>

        {/* Col 4: Location (4-column layout only) */}
        {fourCol && d.showFooterLocation !== false && (
          <div className="space-y-3" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer location">
            <p className="fm-footer-heading text-white/75 text-[11px] uppercase tracking-[0.25em] mb-4"><span data-studio-copy="footerLocationHeading">{getCopy(settings?.design, "footerLocationHeading")}</span></p>
            <p><span data-studio-copy="footerLocation">{getCopy(settings?.design, "footerLocation")}</span></p>
            <a
              href={`mailto:${settings?.info?.email || "lyricalmyricalbooks@gmail.com"}`}
              className="block hover:text-white transition-colors"
            >
              {settings?.info?.email || "lyricalmyricalbooks@gmail.com"}
            </a>
          </div>
        )}
        </>}
      </div>

      {/* No policies written yet → no lone "Legal" heading or empty ruled strip. */}
      {grouped && policyKeys.length > 0 && <div {...regionProps("footerLegal")} className="fm-footer-legal fm-footer-rule fm-footer-text fm-footer-bar border-t border-white/20 flex flex-wrap items-baseline gap-x-6 gap-y-3 text-[11px] text-white/70" data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer legal links">
        {d.showFooterLegalHeading !== false && <span className="fm-footer-heading text-[11px] uppercase tracking-[0.2em] text-white/75" data-studio-copy="footerLegalHeading">{getCopy(d, "footerLegalHeading")}</span>}
        {policyKeys.map(k => <Link key={k} to={"/page/" + policySlug(k)} className="hover:text-white transition-colors">{policyTitle(d, k)}</Link>)}
      </div>}

      {/* The shop's name set huge across the bottom (decoration: it is already in the footer's words and links). */}
      {footerBigName(d) && d.footerNameLast !== true && bigName}

      {/* Bottom bar: copyright on the left; payment icons, social icons and the Admin link on the right. */}
      <div {...regionProps("footerBottom")} data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer bottom bar"
        data-footer-places={placed ? "" : undefined}
        className={`fm-footer-rule fm-footer-bar border-t border-white/20 ${placed ? "" : "flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between"}`}>
        {placed ? FOOTER_SPOTS.map(spot) : <>
          {smallPrint}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Style › Footer & social links › Currency picker in the footer (off by default). */}
            {currency}
            {payIcons}
            {accountIcons}
            {adminLink}
          </div>
        </>}
      </div>
      {footerBigName(d) && d.footerNameLast === true && bigName}
      </div>}
      {/* Style › Footer & social links › Back to top button (off by default); fixed to a bottom corner. */}
      <BackToTop design={d} />
    </footer>
  );
}
