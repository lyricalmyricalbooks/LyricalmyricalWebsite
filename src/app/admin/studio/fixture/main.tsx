// Development-only entry for studio-fixture.html: the real Studio with an in-memory adminApi.
// Browser checks (scripts/studio-e2e.mjs) read window.__studioFixture.calls to see what Studio
// would have saved.
import { createRoot } from "react-dom/client";
import "../../../../styles/index.css";
import { adminApi } from "../../api";
import { StudioEditor } from "../StudioEditor";
import { createStudioFixture, installFakeStudioApi, fixtureBooksWithPhotos } from "./fakeStudioApi";
import { parseStudioLocation } from "../../../lib/studioLocation";
import { setAiTransport } from "../../aiWriter";

// `?live=1` loads a snapshot of the published design (features/site/__fixtures__/liveDesign.json).
// `?night=1` shows Studio in the admin's dark appearance.
const night = new URLSearchParams(location.search).has("night");
const live = new URLSearchParams(location.search).has("live")
  ? (await import("../../../features/site/__fixtures__/liveDesign.json")).default as any : null;
const fixture = createStudioFixture({
  ...(live ? { settings: { design: live.design, draftDesign: live.design } } : {}),
  // `?media=denied` behaves as if the media library's Firestore rules weren't deployed yet.
  mediaDenied: new URLSearchParams(location.search).get("media") === "denied",
  // `?photos=1` gives every book a photo, as a real shop has.
  ...(new URLSearchParams(location.search).has("photos") ? { books: fixtureBooksWithPhotos() } : {}),
});
// `?homeOff=1`: the site opens straight on the Shop page.
if (new URLSearchParams(location.search).has("homeOff")) for (const k of ["design", "draftDesign"]) if (fixture.settings[k]) fixture.settings[k] = { ...fixture.settings[k], showHero: false };
// Version history starts with the published design kept once (Studio › Theme actions › Version history).
fixture.versions = [{ id: "v-published", kind: "published", label: "Published 8 Oct 2026", createdAt: "2026-10-08T15:00:00.000Z", design: JSON.parse(JSON.stringify(fixture.settings.design)) }];
installFakeStudioApi(adminApi as any, fixture);
(window as any).__studioFixture = fixture;
// AI writing (3.0 phase 8): browser checks set `__studioFixture.aiAnswer(body) → { status, data }`; without it the
// shop behaves as if the month's AI limit was used up. Every request is recorded like a save.
setAiTransport(async body => {
  fixture.calls.push({ method: "aiWrite", args: [body] } as any);
  const answer = (fixture as any).aiAnswer?.(body);
  return answer || { status: 402, data: { error: "The AI has used this month's limit, so it's paused until next month. Raise the limit in Settings › General › AI writing assistant to keep going.", needsSettings: true } };
});

createRoot(document.getElementById("root")!).render(
  <div style={{ background: "transparent" }}>
    <div className="fixed inset-0 z-[200] bg-black">
      <StudioEditor settings={fixture.settings} appearance={night ? "dark" : "light"} initialLocation={parseStudioLocation(location.hash) || undefined} onOpenAdmin={(place, from) => { (window as any).__studioAdmin = { place, from }; }} onExit={() => { (window as any).__studioExited = true; }} />
    </div>
  </div>,
);
