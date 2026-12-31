// The bookshops' trade page (Trade.tsx). Token-driven only, so it follows Studio's palette, outline and shadow.
// The fm-co-* names are the shared checkout fields (CheckoutFields, CountryField), dressed for this page.
const S = ".fm-trade";
const LINE = "rgba(var(--fg-rgb), .18)", INK = "rgb(var(--fg-rgb))", EDGE = "var(--rp-outline, rgb(var(--fg-rgb)))";

export const TRADE_CSS = [
  `${S}{width:100%;max-width:1440px;margin:0 auto;padding:56px 68px 90px;color:${INK};font-size:15px;line-height:1.5;flex:1;}`,
  `${S} *{box-sizing:border-box;}`,
  `${S} .tr-h1{font-size:48px;line-height:1;margin:0;letter-spacing:-.02em;word-spacing:.08em;text-transform:var(--rp-heading-transform, uppercase);}`,
  `${S} .tr-h2{font-size:22px;line-height:1.2;margin:0;letter-spacing:-.01em;word-spacing:.08em;}`,
  `${S} .tr-muted{color:var(--muted, currentColor);}`,
  `${S} .tr-small{font-size:13px;}`,
  `${S} .tr-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px 24px;margin-bottom:34px;}`,
  `${S} .tr-top p{margin:12px 0 0;}`,
  `${S} .tr-links{display:flex;gap:8px 24px;flex-wrap:wrap;}`,
  `${S} .tr-link{background:none;border:0;padding:0;color:inherit;font:inherit;font-size:14px;text-decoration:underline;text-underline-offset:4px;cursor:pointer;min-height:44px;display:inline-flex;align-items:center;white-space:nowrap;}`,
  `${S} .tr-link:hover{text-decoration-thickness:2px;}`,
  // One centred card: signing in, asking for access, waiting.
  `${S} .tr-card{max-width:520px;margin:0 auto;}`,
  `${S} .tr-card .tr-h1{font-size:34px;}`,
  `${S} .tr-box{background:var(--surface);border:var(--rp-outline-w, 2px) solid ${EDGE};box-shadow:5px 5px 0 var(--btn-bg, var(--accent));padding:26px;}`,
  `${S} .tr-card .tr-box{padding:38px;}`,
  `${S} .tr-lead{margin:12px 0 22px;}`,
  `${S} .tr-btn{display:flex;width:100%;min-height:52px;align-items:center;justify-content:center;gap:12px;padding:14px 18px;margin-top:18px;border:1px solid var(--active-bg);background:var(--active-bg);color:var(--active-fg);font:inherit;font-weight:800;font-size:12px;letter-spacing:.16em;text-transform:uppercase;text-align:center;text-decoration:none;cursor:pointer;}`,
  `${S} .tr-btn:hover:not(:disabled){box-shadow:3px 3px 0 var(--btn-bg, var(--accent));}`,
  `${S} .tr-btn:disabled{opacity:.45;cursor:default;}`,
  `${S} .tr-btn[aria-busy="true"]{cursor:progress;}`,
  `${S} .tr-btn-line{background:transparent;color:inherit;border-color:rgba(var(--fg-rgb), .45);}`,
  `${S} :is(.tr-btn,.tr-link,.tr-step button,.tr-step input,.tr-pay-row input,.tr-order):focus-visible{outline:2px solid var(--rp-focus, var(--accent));outline-offset:3px;}`,
  `${S} .tr-or{display:flex;align-items:center;gap:14px;color:var(--muted, currentColor);font-size:13px;margin:20px 0 14px;}`,
  `${S} .tr-or:before,${S} .tr-or:after{content:"";flex:1;border-top:1px solid ${LINE};}`,
  `${S} .tr-error{margin:16px 0 0;padding:12px 14px;border:1px solid var(--danger);color:var(--danger);font-size:14px;}`,
  // Fields
  `${S} .tr-fields{display:grid;gap:18px;}`,
  `${S} .tr-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px 14px;}`,
  `${S} .fm-co-field{display:flex;flex-direction:column;gap:7px;min-width:0;position:relative;}`,
  `${S} .fm-co-label{font-size:14px;font-weight:600;letter-spacing:0;text-transform:none;font-family:inherit;}`,
  `${S} .fm-co-input:not(#fm-studio){width:100%;height:48px;padding:0 14px;background:transparent;color:inherit;border:1px solid rgba(var(--fg-rgb), .5);border-radius:0;font:inherit;font-size:16px;outline:none;}`,
  `${S} .fm-co-input:not(#fm-studio):focus{border-color:${INK};box-shadow:inset 0 0 0 1px ${INK};}`,
  `${S} .fm-co-input:not(#fm-studio)[aria-invalid="true"]{border-color:var(--danger);}`,
  `${S} .fm-co-input::placeholder{color:var(--muted, currentColor);}`,
  `${S} .fm-co-select{position:relative;}`,
  `${S} .fm-co-select .fm-co-input{appearance:none;-webkit-appearance:none;padding-right:42px;cursor:pointer;}`,
  `${S} select.fm-co-input option{background:var(--surface);color:${INK};}`,
  `${S} .fm-co-chevron{position:absolute;right:14px;top:50%;transform:translateY(-50%);pointer-events:none;}`,
  `${S} .fm-address-suggest{border:2px solid ${INK} !important;border-radius:0 !important;background:var(--surface) !important;box-shadow:none !important;}`,
  `${S} .fm-address-suggest :is(button,p,li,span){color:${INK} !important;}`,
  `${S} .fm-address-suggest :is([aria-selected="true"] > button,button[aria-selected="true"]){background:rgba(var(--fg-rgb), .1) !important;}`,
  // The order list
  `${S} .tr-grid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:48px;align-items:start;}`,
  `${S} .tr-side{position:sticky;top:24px;}`,
  `${S} .tr-find{max-width:360px;margin-bottom:22px;}`,
  `${S} .tr-head,${S} .tr-row{display:grid;grid-template-columns:64px minmax(0,1fr) 92px 92px 84px 132px 100px;gap:18px;align-items:center;}`,
  `${S} .tr-head{font-size:13px;color:var(--muted, currentColor);padding-bottom:12px;border-bottom:3px solid ${EDGE};}`,
  `${S} .tr-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}`,
  `${S} .tr-mid{text-align:center;}`,
  `${S} .tr-rows{list-style:none;margin:0;padding:0;}`,
  `${S} .tr-row{padding:14px 0;border-bottom:1px solid ${LINE};}`,
  `${S} .tr-cover{width:64px;height:64px;object-fit:cover;display:block;background:rgba(var(--fg-rgb), .08);}`,
  `${S} .tr-title{display:block;font-weight:600;font-size:16px;line-height:1.3;overflow-wrap:anywhere;}`,
  `${S} .tr-yours{font-weight:700;}`,
  `${S} .tr-phone{display:none;}`,
  `${S} .tr-step{display:grid;grid-template-columns:44px 44px 44px;height:46px;border:1px solid rgba(var(--fg-rgb), .45);}`,
  `${S} .tr-step button{background:none;border:0;color:inherit;font-size:18px;line-height:1;cursor:pointer;padding:0;}`,
  `${S} .tr-step button:hover:not(:disabled){background:rgba(var(--fg-rgb), .12);}`,
  `${S} .tr-step button:disabled{opacity:.3;cursor:default;}`,
  `${S} .tr-step input{width:100%;height:100%;border:0;border-radius:0;padding:0;background:transparent;color:inherit;text-align:center;font:inherit;font-size:16px;font-variant-numeric:tabular-nums;}`,
  `${S} .tr-step[data-on="true"] input{background:var(--active-bg);color:var(--active-fg);font-weight:700;}`,
  // Totals
  `${S} .tr-lines{margin:16px 0 0;}`,
  `${S} .tr-line{display:flex;justify-content:space-between;gap:16px;padding:6px 0;font-variant-numeric:tabular-nums;}`,
  `${S} .tr-line dt{min-width:0;overflow-wrap:anywhere;}`,
  `${S} .tr-line dd{margin:0;white-space:nowrap;}`,
  `${S} .tr-line.tr-sum{border-top:1px solid ${LINE};margin-top:10px;padding-top:14px;font-weight:700;font-size:20px;}`,
  // Check and done
  `${S} .tr-sec{border-top:1px solid ${LINE};padding:20px 0 30px;}`,
  `${S} .tr-sec:first-child{border-top:3px solid ${EDGE};}`,
  `${S} .tr-sec-head{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px;margin-bottom:6px;}`,
  `${S} .tr-sec p{margin:0;}`,
  `${S} .tr-pay{border:1px solid rgba(var(--fg-rgb), .4);margin-top:12px;}`,
  `${S} .tr-pay[data-on="true"]{border-color:${INK};box-shadow:inset 0 0 0 1px ${INK};}`,
  `${S} .tr-pay-row{display:flex;gap:14px;padding:18px;cursor:pointer;}`,
  `${S} .tr-pay-row input{flex:none;width:20px;height:20px;margin:2px 0 0;accent-color:${INK};}`,
  `${S} .tr-pay-row b{display:block;font-size:16px;font-weight:600;}`,
  `${S} .tr-card-form{padding:0 18px 18px;}`,
  `${S} .tr-orders{list-style:none;margin:0;padding:0;}`,
  `${S} .tr-order{display:flex;justify-content:space-between;gap:16px;padding:14px 0;color:inherit;text-decoration:none;flex:1;min-width:0;}`,
  `${S} .tr-past{display:flex;align-items:center;gap:0 28px;border-bottom:1px solid ${LINE};}`,
  `${S} .tr-note{margin:0 0 18px;padding:12px 14px;border:1px solid ${LINE};font-size:15px;}`,
  `${S} a.tr-order:hover b{text-decoration:underline;text-underline-offset:4px;}`,
  `${S} .tr-order b{font-weight:600;overflow-wrap:anywhere;}`,
  `${S} .tr-order span{display:block;}`,
  `${S} .tr-order .tr-muted{font-size:14px;}`,
  `${S} .tr-late{color:var(--danger);}`,
  `${S} .tr-bar{display:none;}`,
  `${S} .tr-preview{display:flex;overflow-x:auto;scrollbar-width:none;gap:6px;max-width:1440px;margin:0 auto 28px;}`,
  `${S} .tr-preview button{flex:none;border:1px dashed rgba(var(--fg-rgb), .5);background:none;color:inherit;font:inherit;font-size:12px;padding:7px 12px;cursor:pointer;}`,
  `${S} .tr-preview button[aria-pressed="true"]{border-style:solid;background:rgba(var(--fg-rgb), .12);}`,

  // Smaller desktops and tablets: the order box goes under the list, then the columns close up.
  `@media (max-width:1400px){${S}{padding-left:40px;padding-right:40px;}${S} .tr-grid{gap:32px;grid-template-columns:minmax(0,1fr) 300px;}${S} .tr-head,${S} .tr-row{grid-template-columns:64px minmax(0,1fr) 84px 84px 132px 92px;gap:14px;}${S} .tr-head .tr-left,${S} .tr-row .tr-left{display:none;}${S} .tr-stock{display:block;}}`,
  `@media (min-width:1401px){${S} .tr-stock{display:none;}}`,
  `@media (max-width:1140px){${S} .tr-grid{display:block;}${S} .tr-side{position:static;margin-top:32px;}${S} .tr-list .tr-side{display:none;}${S} .tr-list{padding-bottom:70px;}`
    + `${S} .tr-bar{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:40;align-items:center;justify-content:space-between;gap:16px;padding:12px 40px calc(12px + env(safe-area-inset-bottom, 0px));background:var(--surface);border-top:2px solid ${EDGE};}`
    + `${S} .tr-bar b{display:block;font-size:19px;line-height:1.25;}${S} .tr-bar .tr-btn{width:auto;margin:0;padding:0 26px;}}`,
  `@media (max-width:700px){${S}{padding:28px 20px 70px;}${S} .tr-past{display:block;padding-bottom:6px;}${S} .tr-past .tr-order{padding-bottom:4px;}${S} .tr-h1{font-size:34px;}${S} .tr-top{display:block;margin-bottom:22px;}${S} .tr-top .tr-links{margin-top:6px;}`
    + `${S} .tr-card .tr-box{padding:26px 22px;}${S} .tr-find{max-width:none;margin-bottom:18px;}`
    + `${S} .tr-head,${S} .tr-row .tr-full,${S} .tr-row .tr-sumcell,${S} .tr-stock{display:none;}${S} .tr-rows{border-top:3px solid ${EDGE};}`
    + `${S} .tr-row{grid-template-columns:72px minmax(0,1fr) auto;gap:6px 14px;padding:16px 0;}${S} .tr-row .tr-cover{width:72px;height:72px;}${S} .tr-row .tr-pic{grid-row:1/3;align-self:start;}${S} .tr-row .tr-name{grid-column:2/4;}`
    + `${S} .tr-row .tr-yours{text-align:left;font-size:17px;white-space:normal;}${S} .tr-phone{display:block;font-weight:400;font-size:13px;color:var(--muted, currentColor);}`
    + `${S} .tr-bar{padding-left:20px;padding-right:20px;}}`,
  // The owner's layouts (Studio › Bookshops page): bigger covers, cards, and where the order box and the sign-in card sit.
  `${S}[data-list="covers"] .tr-row .tr-cover{width:120px;height:120px;object-fit:contain;}`,
  `@media (min-width:701px){${S}[data-list="covers"] :is(.tr-head,.tr-row){grid-template-columns:120px minmax(0,1fr) 92px 92px 84px 132px 100px;}}`,
  `@media (min-width:701px) and (max-width:1400px){${S}[data-list="covers"] :is(.tr-head,.tr-row){grid-template-columns:120px minmax(0,1fr) 84px 84px 132px 92px;}}`,
  `@media (max-width:700px){${S}[data-list="covers"] .tr-row{grid-template-columns:104px minmax(0,1fr) auto;}${S}[data-list="covers"] .tr-row .tr-cover{width:104px;height:104px;}}`,
  `${S}[data-list="cards"] :is(.tr-head,.tr-full,.tr-sumcell,.tr-row > .tr-left){display:none;}`,
  `${S}[data-list="cards"] .tr-rows{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:36px 24px;border-top:3px solid ${EDGE};padding-top:26px;}`,
  `${S}[data-list="cards"] .tr-row{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr auto auto;gap:12px;align-items:start;padding:0;border:0;}`,
  `${S}[data-list="cards"] .tr-row :is(.tr-pic,.tr-name){grid-row:auto;grid-column:1;}`,
  `${S}[data-list="cards"] .tr-row .tr-cover{width:100%;height:auto;aspect-ratio:1;object-fit:contain;}`,
  `${S}[data-list="cards"] .tr-row .tr-yours{text-align:left;font-size:17px;white-space:normal;}`,
  `${S}[data-list="cards"] .tr-phone{display:block;font-weight:400;font-size:13px;color:var(--muted, currentColor);}`,
  `${S}[data-list="cards"] .tr-name .tr-stock{display:none;}`,
  `${S}[data-list="cards"] .tr-step{grid-template-columns:1fr 1fr 1fr;}`,
  `@media (max-width:700px){${S}[data-list="cards"] .tr-rows{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px 14px;padding-top:20px;}}`,
  `@media (min-width:1141px){${S}[data-order-box="left"] .tr-list{grid-template-columns:340px minmax(0,1fr);}${S}[data-order-box="left"] .tr-list > .tr-side{order:-1;}`
    + `${S}[data-order-box="under"] .tr-list{display:block;}${S}[data-order-box="under"] .tr-list > .tr-side{position:static;max-width:460px;margin:36px 0 0 auto;}}`,
  `@media (min-width:1141px) and (max-width:1400px){${S}[data-order-box="left"] .tr-list{grid-template-columns:300px minmax(0,1fr);}}`,
  `${S}[data-card="left"] .tr-card{margin-left:0;}`,
  `@media (max-width:400px){${S} .tr-phone{font-size:12.5px;}${S} .tr-step{grid-template-columns:40px 40px 40px;}${S} .tr-two.tr-two-names{grid-template-columns:minmax(0,1fr);}}`,
].join("\n");

export const TRADE_LISTS = [{ id: "", label: "A list" }, { id: "covers", label: "Bigger covers" }, { id: "cards", label: "Cards" }] as const;
export const TRADE_ORDER_BOXES = [{ id: "", label: "Right" }, { id: "left", label: "Left" }, { id: "under", label: "Under" }] as const;
export const TRADE_CARDS = [{ id: "", label: "In the middle" }, { id: "left", label: "On the left" }] as const;
const known = (list: readonly { id: string }[], id: unknown) => list.find(x => x.id && x.id === id)?.id;
/** The page's own frame, with the layouts the owner picked; nothing picked adds nothing. */
export const tradeFrame = (design: any) => ({ className: "fm-trade", "data-list": known(TRADE_LISTS, design?.tradeListLayout), "data-order-box": known(TRADE_ORDER_BOXES, design?.tradeOrderBox), "data-card": known(TRADE_CARDS, design?.tradeCardPlace) });
