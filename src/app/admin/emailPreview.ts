// What each shop email looks like, drawn the way the server draws it (functions/index.js › compileEmailTemplate).
// Settings › Email sender previews every email here; Promote › Launches previews its own four.
import { placeItemsTable, risoButton, risoLayout, slipBox, slipButton, slipFacts, slipHeadline, slipLayout, SLIP_WORDS, slipWords } from "./emailTheme";
import { launchCover, orderPreviewVars, previewItemsTable, previewSlip, SLIP_HEADLINES } from "./emailPreviewData";
import { fillSample, PLACEHOLDERS, withRequiredPlaceholders, type TemplateFields } from "./emailTemplateChecks";
import { DEFAULT_SETTINGS, type NotificationSettings, type TemplateKey } from "./emailDefaults";

/** The receipt and "on its way" have their own words in the Order slip look; the other emails share theirs with Classic. */
export const ownSlipWords = (id: TemplateKey): (TemplateFields & Record<string, any>) | null => (SLIP_WORDS as Record<string, any>)[id] || null;

/** One email as a reader would see it. `launch`: a real coming book's own details (Promote › Launches), and the line under the letter. */
export function compilePreviewHtml(templateId: TemplateKey, data: NotificationSettings, order: any = null, launch?: { values: Record<string, string>; cover: string; foot: string }) {
  const brand: Partial<NotificationSettings["brand"]> = data.brand || {};
  const brandColor = brand.brandColor || "#e8402a";
  
  const slipLook = brand.emailStyle === "slip";
  const ownWords = slipLook ? ownSlipWords(templateId) : null;
  const template: TemplateFields = slipLook ? slipWords(templateId, data[templateId] || DEFAULT_SETTINGS[templateId]) : data[templateId] || DEFAULT_SETTINGS[templateId];
  // Same rules as the server: empty fields fall back to the default, required lines come back,
  // unknown placeholders read as blank.
  const fallback = DEFAULT_SETTINGS[templateId];
  const body = withRequiredPlaceholders(templateId, template.body || ownWords?.body || fallback.body);
  const values = { ...orderPreviewVars(order), ...launch?.values };
  const isLaunch = templateId.startsWith("launch_");
  // A launch email shows the book's cover where the others list what was bought.
  const table = () => (isLaunch ? launchCover(launch?.cover || "", values.item_title || "", brand.emailTheme) : previewItemsTable(order, brand.emailTheme));
  const buttonText = fillSample(templateId, template.buttonText || "", values);
  const signoff = fillSample(templateId, ownWords ? template.signoff : template.signoff || fallback.signoff, values);
  // {{items_table}} survives filling so it lands where the owner put it, as the server does.
  const hasTable = (PLACEHOLDERS[templateId as keyof typeof PLACEHOLDERS] || []).includes("items_table");
  const placed = placeItemsTable(fillSample(templateId, body, hasTable ? { ...values, items_table: "{{items_table}}" } : values).replace(/\n/g, "<br/>"), hasTable ? table() : "");
  const finalBody = placed.body;

  const ctaButtonHtml = buttonText ? risoButton("#", buttonText, brandColor, brand.emailTheme) : "";

  const itemsTableHtml = placed.after;

  const signoffHtml = signoff.replace(/\n/g, "<br/>");

  const foot = launch?.foot ? `<p style="margin-top:28px;font-size:11px;color:#888;">${launch.foot}</p>` : "";

  if (slipLook) {
    const theme = brand.emailTheme;
    const slip = previewSlip(templateId, order, template);
    // As on the server: the slip replaces the order table; without a slip the table keeps its place.
    const slipPlaced = placeItemsTable(fillSample(templateId, body, hasTable ? { ...values, items_table: "{{items_table}}" } : values).replace(/\n/g, "<br/>"), hasTable && !slip ? table() : "");
    const headline = slipHeadline(fillSample(templateId, template.headline || SLIP_HEADLINES[templateId] || "", values));
    return slipLayout(`
    <div class="sl-lead"><p style="margin:0;color:${theme === "dark" ? "#a9a9a9" : "#5c5c5c"};">${slipPlaced.body}</p></div>
    ${slipPlaced.after}
    ${buttonText ? slipButton("#", buttonText, brandColor, theme) : ""}
    ${slip ? slipBox(slip.box, { accent: brandColor, theme }) : ""}
    ${slip ? slipFacts(slip.facts, { theme }) : ""}
    ${signoffHtml ? `<p style="margin:30px 0 0;font-weight:600;">${signoffHtml}</p>` : ""}
    ${foot}
  `, { headline, ref: slip ? "" : values.order_id ? `No. ${values.order_id}` : (PLACEHOLDERS[templateId as keyof typeof PLACEHOLDERS] || []).includes("order_id") ? "No. LM-98241" : "", logoUrl: brand.logoUrl || "", accent: brandColor, theme, siteUrl: "https://lyricalmyricalbooks.com" });
  }

  return risoLayout(`
    <p style="margin-top:0;">${finalBody}</p>
    ${ctaButtonHtml}
    ${itemsTableHtml}
    <p style="margin-top:30px;font-weight:600;">${signoffHtml}</p>
    ${foot}
  `, { logoUrl: brand.logoUrl || "", accent: brandColor, theme: brand.emailTheme });
}
