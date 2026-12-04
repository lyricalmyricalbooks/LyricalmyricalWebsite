// `pnpm run test:year-ahead`: the whole vitest suite with the clock moved ahead (scripts/shiftedClock.ts).
// Same config as `pnpm test`, plus that one setup file and more time per test (the full run is slower).
import { mergeConfig } from "vite";
import viteConfig from "../vite.config";

export default (env: any) => mergeConfig((viteConfig as any)(env), {
  root: new URL("..", import.meta.url).pathname,
  test: { setupFiles: [new URL("./shiftedClock.ts", import.meta.url).pathname], testTimeout: 30_000 },
});
