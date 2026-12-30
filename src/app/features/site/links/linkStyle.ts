// The link page (LinkPage.tsx), look A "poster first". Every colour and font is a theme variable, so it wears the shop's
// website and follows Studio › Style. `--lp-line` (the red outline) is worked out in LinkPage.tsx so it stays readable.
const S = ".fm-lp";
const HAIR = "1px solid rgba(var(--fg-rgb),.2)", RULE = "2px solid rgba(var(--fg-rgb),.86)", SOFT = "rgba(var(--fg-rgb),.72)";

export const LINK_CSS = [
  `${S}{min-height:100vh;min-height:100dvh;color:rgb(var(--fg-rgb));font-size:16px;line-height:1.4;}`,
  `${S} *{box-sizing:border-box;}`,
  `${S}-page{width:100%;max-width:480px;margin:0 auto;padding:22px 18px 34px;display:flex;flex-direction:column;gap:26px;}`,
  `@media (min-width:768px){${S}-page{padding-top:44px;padding-bottom:60px;}}`,
  `${S} a{color:inherit;text-decoration:none;}`,
  `${S} :is(a,button,input):focus-visible{outline:3px solid var(--rp-focus, var(--accent));outline-offset:3px;}`,
  `${S}-name{margin:0;font-size:25px;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere;}`,
  `${S}-name a{display:inline-flex;align-items:center;min-height:44px;margin:-8px 0;}`,
  // The big card
  `${S}-top{display:block;}`,
  `${S}-top img{display:block;width:100%;height:auto;margin-bottom:14px;}`,
  `${S}-top h2{margin:0;font-size:19px;line-height:1.2;font-weight:500;text-wrap:balance;overflow-wrap:anywhere;}`,
  `${S}-top p{margin:5px 0 0;font-size:14px;color:${SOFT};}`,
  `${S}-go{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:14px;padding:12px 14px;border:1.5px solid var(--btn-bg);color:var(--lp-line);font-size:13.5px;font-weight:700;line-height:1.2;letter-spacing:.06em;text-align:center;text-transform:uppercase;}`,
  `${S} a:hover ${S}-go{background:var(--btn-bg);color:var(--btn-text);}`,
  // Books
  `${S}-head{margin:0;padding-bottom:9px;border-bottom:${RULE};font-size:15px;line-height:1.3;font-weight:400;color:${SOFT};}`,
  `${S} ul{list-style:none;margin:0;padding:0;}`,
  `${S}-book{display:flex;align-items:center;gap:13px;padding:11px 0;border-bottom:${HAIR};}`,
  `${S}-book > :first-child{flex:none;width:62px;height:62px;object-fit:cover;background:rgba(var(--fg-rgb),.08);}`,
  `${S}-words{flex:1;min-width:0;overflow-wrap:break-word;}`,
  `${S}-words b{display:block;font-size:16px;line-height:1.25;font-weight:400;}`,
  `${S}-words small{display:block;margin-top:2px;font-size:14px;line-height:1.3;color:${SOFT};}`,
  `${S}-price{flex:none;font-size:14.5px;font-weight:700;white-space:nowrap;}`,
  // Email sign-up
  `${S}-join h2{margin:0;font-size:19px;line-height:1.2;font-weight:500;overflow-wrap:anywhere;}`,
  `${S}-join p{margin:5px 0 0;font-size:14px;color:${SOFT};}`,
  `${S}-join form{display:flex;margin-top:12px;}`,
  `${S}-join input:not(#fm-studio){flex:1;min-width:0;height:50px;padding:0 12px;border:1px solid rgba(var(--fg-rgb),.5);border-right:0;border-radius:0;background:transparent;color:inherit;font:inherit;font-size:16px;}`,
  `${S}-join input::placeholder{color:${SOFT};opacity:1;}`,
  `${S}-join button:not(#fm-studio){flex:none;height:50px;padding:0 18px;border:0;border-radius:0;background:var(--btn-bg);color:var(--btn-text);font:inherit;font-size:15px;font-weight:700;cursor:pointer;}`,
  `${S}-join button:disabled{cursor:progress;}`,
  `${S}-join :is(input,button):focus-visible{position:relative;z-index:1;}`,
  `${S}-join [role="status"]{margin-top:12px;font-size:15px;color:inherit;}`,
  // Links, one list however many follow each other
  `${S}-links{border-top:${RULE};}`,
  `${S}-links a{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:54px;padding:10px 0;border-bottom:${HAIR};font-size:16.5px;line-height:1.3;overflow-wrap:anywhere;}`,
  `${S}-links small{display:block;font-size:14px;color:${SOFT};}`,
  `${S}-links i{flex:none;font-style:normal;}`,
  `${S}-book:hover b,${S}-links a:hover span{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;}`,
].join("\n");
