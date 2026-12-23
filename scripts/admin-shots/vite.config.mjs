// The admin on made-up data: the project's own Vite config with Firestore swapped for scripts/admin-shots/fakeFirestore.js.
import path from "node:path";
import { mergeConfig } from "vite";
import base from "../../vite.config.ts";
const fake = path.resolve(import.meta.dirname, "fakeFirestore.js");
const root = path.resolve(import.meta.dirname, "../..");
export default mergeConfig(typeof base === "function" ? await base({ mode: "development", command: "serve" }) : base, {
  root, cacheDir: path.join(root, "node_modules/.vite-admin-shots"),
  // Nobody is signed in on made-up data, so the server call for Google's figures gets a pretend sign-in: shoot.mjs answers it.
  plugins: [{ name: "shots-google", enforce: "pre", transform: (code, id) => (id.includes("/admin/googleAnalytics.ts") ? code.replace("await auth.currentUser?.getIdToken()", '"shots"') : /\/admin\/(BackupsExportCard|notificationApi|assistant\/assistantApi)\.tsx?/.test(id) || id.endsWith("/admin/api.ts") ? code.replaceAll("await auth.currentUser?.getIdToken()", '"shots"') : null) }],
  resolve: { alias: [{ find: /^firebase\/firestore(\/lite)?$/, replacement: fake }] },
});
