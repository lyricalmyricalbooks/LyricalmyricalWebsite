// Builds the practice copy: `pnpm exec vite build --config scripts/phone-try/vite.config.mjs` (PHONE_TRY=<folder> to choose
// where). The admin's own code, with the shop behind it swapped for stand-ins that live in the page.
import path from "node:path";
import { cpSync } from "node:fs";
import { defineConfig } from "vite";
import shots from "../admin-shots/vite.config.mjs";
const here = import.meta.dirname, root = path.resolve(here, "../.."), at = (p) => path.join(root, p);
const firebase = path.join(here, "stand-in/firebase.js");
const SWAP = {
  [at("src/lib/firebase.ts")]: firebase, [at("src/lib/firebaseApp.ts")]: firebase, [at("src/lib/firestoreLite.ts")]: firebase,
  [at("src/app/lib/functionsBase.ts")]: path.join(here, "stand-in/server.js"), [at("src/app/admin/studio/StudioWorkspace.tsx")]: path.join(here, "stand-in/StudioWorkspace.jsx"),
  [at("src/app/admin/studio/fetchDesigner.ts")]: path.join(here, "stand-in/StudioWorkspace.jsx"), [at("src/lib/legacyFirebase.ts")]: firebase,
};
const keep = /^(figma-asset-resolver|latest-app-update|shop-words-only|vite:react|@tailwindcss)/;
const plugins = (await Promise.all([shots.plugins].flat(9))).flat(9).filter((p) => p && keep.test(p.name));
const out = path.resolve(process.env.PHONE_TRY || at("node_modules/.phone-try"));

const practice = {
  name: "phone-try", enforce: "pre",
  async resolveId(source, from) {
    if (/^firebase\/(app|auth|app-check|storage|database)$/.test(source)) return firebase;
    if (!from || !/^[.@/]/.test(source)) return null;
    const found = await this.resolve(source, from, { skipSelf: true });
    return found && SWAP[found.id.split("?")[0]] || null;
  },
  transform(code, id) {
    let s = code;
    if (id.endsWith("/admin/Dashboard.tsx")) s = s.replaceAll("import.meta.env.DEV", "true").replaceAll("new URLSearchParams(window.location.search)", 'new URLSearchParams("debug=true&sample=assistant")');
    if (/\/admin-shots\/(seed|fakeFirestore)\.js$/.test(id)) s = s.replaceAll("location.search", '"?link=on&covers=1"');
    if (id.endsWith("/admin-shots/seed.js")) s = s.replace(/^const live = .*$/m, 'import { live } from "../phone-try/shop.js";');
    if (id.endsWith("/admin/orderPrint.ts")) s = s.replaceAll("frame.contentWindow?.print()", 'window.dispatchEvent(new Event("practice-print"))');
    // The assistant's made-up shop sells the press's books here.
    if (id.endsWith("/assistant/assistantSample.ts")) s = s.replace(/const long = "(?:[^"\\]|\\.)*"/, 'const long = "Practice words. In your shop the assistant writes this from what the book\'s page already says."').replaceAll("Harbour Light", "The Hound").replaceAll("Night Walks", "Un Fantastico Altrove").replaceAll("Winter Rooms", "Sistema_non_autorizzato").replaceAll("Fog Zine", "INJURED? Zine");
    // No real address of the shop's anywhere in the page.
    s = s.replace(/\blyricalmyricalbooks@gmail\.com|[\w.-]+@lyricalmyricalbooks\.com/gi, "shop@example.com").replace(/456 Montrose Ave(nue)?/gi, "12 Example Street").replace(/M6G ?3H1/g, "M5V 0A1");
    return s === code ? null : { code: s, map: null };
  },
  closeBundle() { cpSync(path.join(here, "covers"), path.join(out, "covers"), { recursive: true }); },
};
export default defineConfig({
  root: here, base: "./", publicDir: false, cacheDir: at("node_modules/.vite-phone-try"),
  plugins: [practice, ...plugins], resolve: shots.resolve,
  build: { outDir: out, emptyOutDir: true, sourcemap: false, chunkSizeWarningLimit: 9000, rolldownOptions: { input: { index: path.join(here, "index.html"), app: path.join(here, "app.html") } } },
});
