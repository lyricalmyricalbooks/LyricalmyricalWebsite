// The two choices at the top of a picked section, colours and space, write only what they say and can always be taken back.
import { describe, expect, it } from "vitest";
import { phonePhotoFits } from "./mediaLibrary";
import { lostWords, plainWords, sectionColourPatch, sectionColours, spaceNow, spacePatch } from "./sectionLooks";

const put = (settings: any, patch: any) => JSON.parse(JSON.stringify({ ...settings, ...patch }));

describe("a section's colours", () => {
  it("a picked set takes the place of colours given one by one, and leaves everything else alone", () => {
    const was = { title: "Hello", bgColor: "#111111", headingColor: "#ffffff", btnBg: "#e8402a", paddingTop: 40 };
    expect(sectionColours(was)).toMatchObject({ scheme: "", background: "#111111", text: "#ffffff" });
    expect(put(was, sectionColourPatch(was, { scheme: "scheme-2" }))).toEqual({ title: "Hello", colorSchemeId: "scheme-2", paddingTop: 40 });
  });
  it("keeps three colours of its own while another set is tried", () => {
    const own = { background: "#ffe600", text: "#111111", accent: "#d33333" } as any;
    const mine = put({}, sectionColourPatch({}, { scheme: "scheme-yours", own }));
    expect(put(mine, sectionColourPatch(mine, { scheme: "" })).ownColours).toEqual(own);
  });
  it("reads \"transparent\" as no colour of its own", () => expect(sectionColours({ bgColor: "transparent", sectionBackground: "#eeeeee" }).background).toBe("#eeeeee"));
});

describe("words given a colour on the page", () => {
  const settings = { colorSchemeId: "scheme-yours", ownColours: { background: "#ffffff", text: "#111111", accent: "#d33333" }, wordStyles: { title: { size: "L", color: "#fafafa" }, body: { color: "accent" } }, blocks: [{ id: "b", wordStyles: { text: { bold: true, color: "#ffffff" } } }] };
  it("says when the new background hides them, and gives them the section's colour with their size and style kept", () => {
    expect(lostWords(settings)).toBe(true);
    const fixed = put(settings, plainWords(settings));
    expect(lostWords(fixed)).toBe(false);
    expect(fixed.wordStyles).toEqual({ title: { size: "L" }, body: { color: "accent" } });
    expect(fixed.blocks[0]).toEqual({ id: "b", wordStyles: { text: { bold: true } } });
  });
  it("stays silent when they can be read", () => {
    expect(lostWords({ ...settings, ownColours: { ...settings.ownColours, background: "#111111", text: "#ffffff" } })).toBe(false);
    expect(lostWords({ ...settings, colorSchemeId: "" })).toBe(false);
  });
});

describe("space around a section", () => {
  it("Normal brings back the room it had before Cosy and Airy were tried", () => {
    const was = { title: "Hello", paddingTop: 48, mobilePaddingTop: 30 };
    const cosy = put(was, spacePatch("a", was, "cosy")), airy = put(cosy, spacePatch("a", cosy, "airy"));
    expect([spaceNow(was), spaceNow(cosy), spaceNow(airy)]).toEqual(["normal", "cosy", "airy"]);
    expect(put(airy, spacePatch("a", airy, "normal"))).toEqual(was);
  });
});

describe("which photos can have another one for phones", () => {
  const image = (key: string) => ({ key, kind: "image" });
  it("not a background, a video's still or one that has a phone field already", () => {
    expect(phonePhotoFits([image("imageUrl")], "imageUrl")).toBe(true);
    for (const key of ["bgImage", "posterUrl", "mobileImageUrl"]) expect(phonePhotoFits([image(key)], key), key).toBe(false);
    expect(phonePhotoFits([image("imageUrl"), image("mobileImageUrl")], "imageUrl")).toBe(false);
    expect(phonePhotoFits([{ key: "title", kind: "text" }], "title")).toBe(false);
  });
});
