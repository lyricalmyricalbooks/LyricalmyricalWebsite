// Order tracking (OrderTracking.tsx, TrackedOrder.tsx, OrderRequests.tsx): the same calm look as checkout and the
// thank-you page. A big plain heading that says where the order is, steps down the left, facts between thin lines,
// and one outlined "Your order" box with a flat accent shadow.
//
// Every value comes from a Studio › Style › "Order tracking page" control (the `tracking*` design keys); an empty
// control falls back to a theme token, so the page follows the palette. Words: Text & labels › Order tracking.
//   fm-track            page root                 fm-track-title / -lead   heading and the line under it
//   fm-track-grid       left, box, links          fm-track-box     outlined box (order and look-up form)
//   fm-track-steps      li[data-state=done|now|next]                fm-track-facts   ruled rows
//   fm-track-btn        filled button (+ -ghost)  fm-track-link    underlined text link
//   fm-track-notice     message box (data-tone)   fm-track-input   outlined field
import { PHONE_MAX, TABLET_MAX } from "./breakpoints";

const S = ".fm-track";
const has = (v: any) => v !== undefined && v !== null && v !== "";
const clean = (v: any) => String(v).replace(/[;{}<>]/g, "");

export function trackingCss(design: any): string {
  const d = design || {};
  const num = (key: string, fallback: number, min: number, max: number) => {
    const x = Number(d[key]);
    return has(d[key]) && Number.isFinite(x) ? Math.max(min, Math.min(max, x)) : fallback;
  };
  const color = (key: string, fallback: string) => (has(d[key]) ? clean(d[key]) : fallback);
  const fg = "rgb(var(--fg-rgb))";
  const page = "var(--bg-color, Canvas)";
  // The shop's button colour is its loudest colour, so it marks the current step and the box shadow.
  const accent = has(d.buttonColor) ? clean(d.buttonColor) : "var(--accent)";
  const title = num("trackingTitleSize", 60, 32, 96);
  const edgeW = num("trackingBoxOutlineWidth", 2, 0, 6);
  const shadow = num("trackingBoxShadowOffset", 6, 0, 16);
  const cover = num("trackingCoverWidth", 70, 48, 120);
  const total = num("trackingTotalSize", 30, 20, 64);
  const btnH = num("trackingButtonHeight", 54, 44, 80);
  const phone = `@media (max-width:${PHONE_MAX}px)`;
  const wide = `@media (min-width:${TABLET_MAX + 1}px)`;

  return [
    `${S}{--t-fg:${fg};--t-muted:rgba(var(--fg-rgb),.64);--t-rule:${color("trackingRuleColor", "rgba(var(--fg-rgb),.27)")};--t-edge:${color("trackingBoxOutline", fg)};--t-now:${color("trackingStepColor", accent)};--t-btn:${color("trackingButtonBg", fg)};--t-btn-text:${color("trackingButtonText", page)};color:${fg};}`,
    `${S} .fm-track-page{max-width:1200px;margin:0 auto;padding:64px 40px 96px;}`,
    `@media (min-width:1280px){${S} .fm-track-page{padding-left:0;padding-right:0;}}`,
    `${phone}{${S} .fm-track-page{padding:36px 20px 64px;}}`,
    `${S} .fm-track-title{margin:0;font-family:var(--heading-font, inherit);font-size:${title}px;line-height:1;font-weight:400;letter-spacing:-.02em;word-spacing:.08em;text-transform:var(--rp-heading-transform, uppercase);color:${fg};overflow-wrap:break-word;}`,
    `${phone}{${S} .fm-track-title{font-size:${Math.round(title * 0.63)}px;}}`,
    `${S} .fm-track-lead{margin:10px 0 0;font-size:17px;line-height:25px;color:var(--t-muted);}`,
    `${S} .fm-track-muted{color:var(--t-muted);}`,
    `${S} .fm-track-h2{margin:0;font-family:var(--heading-font, inherit);font-size:22px;line-height:28px;font-weight:500;letter-spacing:0;text-transform:none;color:${fg};}`,
    `${S} .fm-track-small{font-size:14px;line-height:20px;color:var(--t-muted);}`,
    // Look-up form: heading left, form right
    `${S} .fm-track-find{display:grid;grid-template-columns:minmax(0,1fr);gap:32px;align-items:start;}`,
    `${wide}{${S} .fm-track-find{grid-template-columns:minmax(0,1fr) minmax(0,500px);gap:84px;padding:24px 0 40px;}}`,
    // The order: progress and facts left, the order box right, links last (under the facts on a wide screen)
    `${S} .fm-track-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:34px;margin-top:44px;align-items:start;}`,
    `${phone}{${S} .fm-track-grid{margin-top:30px;}}`,
    `${wide}{${S} .fm-track-grid{grid-template-columns:minmax(0,1fr) minmax(0,420px);grid-template-rows:auto 1fr;gap:0 84px;}${S} .fm-track-side{grid-column:2;grid-row:1 / span 2;}}`,
    `${S} .fm-track-main{display:flex;flex-direction:column;gap:40px;min-width:0;}`,
    `${phone}{${S} .fm-track-main{gap:30px;}}`,
    `${S} .fm-track-box{border:${edgeW}px solid var(--t-edge);background:${color("trackingBoxBg", "var(--surface, transparent)")};box-shadow:${shadow ? `${shadow}px ${shadow}px 0 ${color("trackingBoxShadowColor", accent)}` : "none"};border-radius:var(--rp-card-radius, 0px);padding:26px;display:flex;flex-direction:column;gap:22px;min-width:0;}`,
    `${phone}{${S} .fm-track-box{padding:20px;}}`,
    // Steps
    `${S} .fm-track-steps{list-style:none;margin:0;padding:0;}`,
    `${S} .fm-track-steps li{position:relative;display:flex;justify-content:space-between;gap:16px;padding:1px 0 30px 46px;}`,
    `${S} .fm-track-steps li:last-child{padding-bottom:0;}`,
    `${S} .fm-track-steps li:not(:last-child)::before{content:"";position:absolute;left:12px;top:26px;bottom:0;width:2px;background:var(--t-rule);}`,
    `${S} .fm-track-steps li[data-state="done"]:not(:last-child)::before{background:${fg};}`,
    `${S} .fm-track-mark{position:absolute;left:0;top:0;width:26px;height:26px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:2px solid rgba(var(--fg-rgb),.4);}`,
    `${S} [data-state="done"] .fm-track-mark{background:${fg};border-color:${fg};color:${page};}`,
    `${S} [data-state="now"] .fm-track-mark{background:var(--t-now);border-color:${fg};}`,
    `${S} .fm-track-step-name{margin:0;font-size:18px;line-height:24px;font-weight:600;}`,
    `${S} [data-state="next"] .fm-track-step-name{color:var(--t-muted);}`,
    `${S} .fm-track-step-note{margin:3px 0 0;font-size:15px;line-height:22px;color:var(--t-muted);}`,
    `${S} .fm-track-when{flex:none;font-size:15px;line-height:24px;color:var(--t-muted);white-space:nowrap;}`,
    // Facts between lines
    `${S} .fm-track-facts{border-bottom:1px solid var(--t-rule);}`,
    `${S} .fm-track-fact{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 0;border-top:1px solid var(--t-rule);}`,
    `${S} .fm-track-facts > .fm-track-fact:first-child,${S} .fm-track-facts > .contents:first-child > .fm-track-fact:first-child{border-top:3px solid ${fg};}`,
    `${S} .fm-track-fact-name{margin:0;font-size:14px;line-height:20px;color:var(--t-muted);}`,
    `${S} .fm-track-fact-value{margin:3px 0 0;font-size:17px;line-height:25px;font-style:normal;overflow-wrap:anywhere;}`,
    `${S} .fm-track-links{display:flex;flex-wrap:wrap;gap:4px 28px;min-width:0;}`,
    `${wide}{${S} .fm-track-links{padding-top:10px;}}`,
    `@media (max-width:${TABLET_MAX}px){${S} .fm-track-links{border-top:1px solid var(--t-rule);padding-top:10px;}}`,
    `${S} .fm-track-links > .fm-track-request{flex-basis:100%;}`,
    `${S} .fm-track-request{display:flex;flex-direction:column;gap:14px;padding:16px 0;}`,
    `${S} .fm-track-link{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:inherit;font:inherit;font-size:14px;line-height:20px;cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;}`,
    `${S} .fm-track-link:hover{text-decoration-thickness:2px;}`,
    // Buttons and fields
    `${S} .fm-track-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:${btnH}px;padding:8px 22px;border:2px solid var(--t-btn);background:var(--t-btn);color:var(--t-btn-text);font-family:var(--button-font, inherit);font-size:13px;line-height:18px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;text-align:center;text-decoration:none;border-radius:var(--rp-card-radius, 0px);cursor:pointer;}`,
    `${S} .fm-track-btn:hover:not(:disabled){opacity:.86;}`,
    `${S} .fm-track-btn:disabled{opacity:.6;cursor:progress;}`,
    `${S} .fm-track-btn-ghost{background:transparent;color:${fg};border-color:${fg};}`,
    `${S} .fm-track-btn-small{min-height:44px;padding:8px 16px;font-size:12px;}`,
    `${S} .fm-track-go{width:100%;max-width:380px;}`,
    `${phone}{${S} .fm-track-go{max-width:none;}}`,
    `${S} :is(.fm-track-btn,.fm-track-input,.fm-track-link):focus-visible{outline:2px solid var(--rp-focus, var(--accent));outline-offset:3px;}`,
    `${S} .fm-track-label{display:block;margin-bottom:8px;font-size:14px;line-height:20px;font-weight:600;}`,
    `${S} .fm-track-input{display:block;box-sizing:border-box;width:100%;min-height:50px;padding:0 14px;border:1px solid rgba(var(--fg-rgb),.54);background:${page};color:${fg};border-radius:0;font-size:16px;}`,
    `${S} textarea.fm-track-input{padding:12px 14px;}`,
    `${S} .fm-track-input::placeholder{color:var(--t-muted);opacity:1;}`,
    // Messages
    `${S} .fm-track-notice{border-left:3px solid var(--t-tone, ${fg});padding:4px 0 4px 16px;font-size:15px;line-height:22px;}`,
    `${S} .fm-track-notice[data-tone="danger"]{--t-tone:var(--danger, var(--accent));}`,
    `${S} .fm-track-notice p{margin:0;}`,
    // The order box
    `${S} .fm-track-lines{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:22px;}`,
    `${S} .fm-track-line{display:grid;grid-template-columns:${cover}px minmax(0,1fr) auto;gap:16px;align-items:center;}`,
    `${S} .fm-track-cover{display:block;width:${cover}px;height:${Math.round(cover * 1.3)}px;object-fit:cover;background:rgba(var(--fg-rgb),.08);}`,
    `${S} .fm-track-line-title{margin:0;font-size:16px;line-height:20px;font-weight:600;}`,
    `${S} .fm-track-line-meta{margin:3px 0 0;font-size:14px;line-height:19px;color:var(--t-muted);overflow-wrap:anywhere;}`,
    `${S} .fm-track-price{font-size:15px;line-height:22px;white-space:nowrap;}`,
    `${S} .fm-track-ledger{margin:0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 16px;font-size:15px;line-height:22px;}`,
    `${S} .fm-track-ledger dt{color:var(--t-muted);}${S} .fm-track-ledger dd{margin:0;text-align:right;}`,
    `${S} .fm-track-total{display:flex;align-items:baseline;justify-content:space-between;gap:16px;border-top:1px solid var(--t-rule);padding-top:18px;}`,
    `${S} .fm-track-total-label{font-size:16px;line-height:22px;font-weight:600;}`,
    `${S} .fm-track-total-amount{margin:0;font-family:var(--heading-font, inherit);font-size:${total}px;line-height:1.1;letter-spacing:-.01em;white-space:nowrap;}`,
  ].join("\n");
}
