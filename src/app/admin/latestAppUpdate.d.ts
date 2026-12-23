// The newest "What's new" note, picked at build time by the `latest-app-update` plugin in vite.config.ts.
declare module "virtual:latest-app-update" {
  const latest: import("./appUpdates").AppUpdate | undefined;
  export default latest;
}
