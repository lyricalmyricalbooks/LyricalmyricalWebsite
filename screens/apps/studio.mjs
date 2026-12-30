// The website designer (Studio), on studio-fixture.html: in-memory data, saves only logged.
import fs from "node:fs";
import path from "node:path";
import { LOOK, PRACTICE } from "./shared.mjs";

// Every kind of page and every tab the designer can open, read from the file that understands designer links.
const read = ({ root }) => {
  const src = fs.readFileSync(path.join(root, "src/app/lib/studioLocation.ts"), "utf8");
  return {
    templates: /const TEMPLATE = \/\^\(([^)]*?)\|page:/.exec(src)[1].split("|"),
    tabs: [.../const TABS = new Set\(\[([^\]]*)\]/.exec(src)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]),
  };
};
const starts = (one) => { const { templates, tabs } = read(one); return [...templates.map((t) => `design/${t}`), ...tabs.map((t) => `design/tab/${t}`)]; };

export default {
  ...PRACTICE, name: "studio", file: "studio-fixture.html", pages: starts,
  // The page the designer's own preview window loads: the shop, fed by the designer.
  fallback: "index.html",
  papers: {},
  dirs: ["src/app/admin/studio"],
  look: { ...LOOK, skip: ["src/app/admin/studio/fixture/"] },
  parts: ["src/app/admin/riso/components.tsx"],
  once: [],
  // The shop drawn in the middle of the designer is the shoppers' website, not a designer screen.
  skip: ["src/app/features/", "src/app/components/"],
  // What the designer remembers between visits would change what the next load opens on.
  init: "if (window === top) { localStorage.clear(); sessionStorage.clear(); }",
  ready: "[data-studio-editor]",
  // The preview is the shoppers' shop, still moving when the picture is taken: blanked, so only Studio is compared.
  mask: "iframe",
  address: (s) => {
    const [, kind, tab] = s.page.split("/");
    return `studio-fixture.html?live=1&audit=1#designer?${kind === "tab" ? `tab=${tab}` : `t=${kind}`}`;
  },
  async starts() { return starts({ root: process.cwd() }).map((page) => ({ page })); },
};
