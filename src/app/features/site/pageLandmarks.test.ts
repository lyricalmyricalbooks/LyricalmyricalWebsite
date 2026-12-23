// Every shop page keeps its content in one <main>, so a screen reader can jump straight to it (axe "landmark-one-main"
// and "region", weekly audit of 23 Dec 2026: Contact, Stockists, Open Call, wishlist, tracking and account had none).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");

describe("page landmarks", () => {
  it.each(["Wishlist.tsx", "OrderTracking.tsx", "Account.tsx"])("%s puts its content, in every state, in one <main>", file => {
    const src = read(file);
    expect(src).toMatch(/<StoreChrome surface="\w+"><main className="contents"><\w+Content \/><\/main><\/StoreChrome>/);
    expect(src.match(/<main\b/g)).toHaveLength(1);
  });
  it("a custom page built from sections has them inside its <main>", () => {
    const src = read("PageView.tsx");
    const main = src.slice(src.indexOf('<main className="contents">'), src.indexOf("</main>"));
    expect(main).toContain("<TemplateSections");
    expect(main).toContain("<PageContentSection");
    expect(main).toContain("{shown.title}</h1>");
  });
});
