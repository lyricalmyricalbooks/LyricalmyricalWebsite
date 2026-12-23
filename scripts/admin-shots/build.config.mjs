// The admin as shoppers' browsers get it (minified, production React), on made-up data: `perf.mjs` measures this build.
import path from "node:path";
import { mergeConfig } from "vite";
import shots from "./vite.config.mjs";
export default mergeConfig(shots, {
  // A production build has no ?debug=true sign-in. This one is never published, so it keeps it.
  plugins: [{ name: "perf-debug-door", enforce: "pre", transform: (code, id) => (id.includes("/admin/Dashboard.tsx") ? code.replaceAll("import.meta.env.DEV", "true") : null) }],
  build: { outDir: process.env.PERF_DIST || path.resolve(import.meta.dirname, "../../node_modules/.admin-perf"), emptyOutDir: true, sourcemap: !!process.env.PERF_MAP },
});
