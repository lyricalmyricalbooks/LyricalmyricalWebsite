import { beforeEach, describe, expect, it, vi } from "vitest";

const saved = vi.hoisted(() => ({ data: undefined as any }));
vi.mock("../../../lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => {
  const snap = () => ({ data: () => saved.data });
  return { doc: () => ({}), getDoc: async () => snap(), runTransaction: (_: unknown, run: any) => run({ get: async () => snap(), set: (_r: unknown, d: any) => { saved.data = d; } }) };
});
import { takenNames, type VisitorLink } from "./visitorLinks";
import { changeLinks, readLinks } from "./visitorLinksStore";

const link = (campaign: string): VisitorLink => ({ id: campaign, name: campaign, place: "story", path: "/", campaign, day: "2027-01-10", mark: false, cost: null });
beforeEach(() => { saved.data = undefined; });

describe("the saved links", () => {
  it("never gives a deleted link's name out again", async () => {
    await changeLinks(rows => [link("low-tide"), link("fair"), ...rows]);
    await changeLinks(rows => rows.filter(l => l.campaign !== "low-tide"));
    await changeLinks(rows => rows.map(l => ({ ...l, mark: true })));
    const now = await readLinks();
    expect([now.links.map(l => l.campaign), now.gone]).toEqual([["fair"], ["low-tide"]]);
    expect(takenNames(now, [], [])).toEqual(["fair", "low-tide"]);
  });
  it("reads a list kept before deleted names were", async () => {
    saved.data = { data: JSON.stringify([link("fair")]), updatedAt: 1 };
    expect(await readLinks()).toMatchObject({ links: [{ campaign: "fair" }], gone: [] });
  });
});
