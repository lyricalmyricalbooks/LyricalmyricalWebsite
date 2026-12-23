// Writes functions/assistantSiteCatalog.json (what is in it: scripts/siteCatalog.ts). `pnpm run build:catalog`.
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
const { catalogText } = await server.ssrLoadModule("/scripts/siteCatalog.ts");
const text = catalogText();
writeFileSync(new URL("../functions/assistantSiteCatalog.json", import.meta.url), text);
await server.close();
console.log(`Wrote functions/assistantSiteCatalog.json (${Math.round(text.length / 1024)} KB).`);
process.exit(0);
