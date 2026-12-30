import { describe, expect, it } from "vitest";
import { hideBlankHeadings } from "./blankHeadings";

describe("hideBlankHeadings", () => {
  it("hides a heading used only as a gap from screen readers and keeps the gap", () => {
    expect(hideBlankHeadings('<h3 class="ql-align-center"><br></h3>')).toBe('<h3 class="ql-align-center" aria-hidden="true"><br></h3>');
    expect(hideBlankHeadings("<h2><strong>&nbsp;</strong></h2>")).toBe('<h2 aria-hidden="true"><strong>&nbsp;</strong></h2>');
  });

  it("leaves headings with words or a picture alone", () => {
    const html = '<h2>Guidelines</h2><h3><strong>1. File type</strong></h3><h2><img src="/a.webp" alt="Poster"></h2><p><br></p>';
    expect(hideBlankHeadings(html)).toBe(html);
  });

  it("does not add the attribute twice", () => {
    const once = hideBlankHeadings("<h2><br></h2>");
    expect(hideBlankHeadings(once)).toBe(once);
  });
});
