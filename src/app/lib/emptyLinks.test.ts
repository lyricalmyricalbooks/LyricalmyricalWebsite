import { describe, expect, it } from "vitest";
import { unwrapEmptyLinks } from "./emptyLinks";

describe("unwrapEmptyLinks", () => {
  it("drops a link around only a space, keeping the space", () => {
    const html = '<p>Visit <strong><a href="/page/submissions" target="_blank">Submissions</a></strong><a href="/page/submissions" target="_blank"> </a>if you have a project.</p>';
    expect(unwrapEmptyLinks(html)).toBe('<p>Visit <strong><a href="/page/submissions" target="_blank">Submissions</a></strong> if you have a project.</p>');
  });
  it("handles empty, non-breaking-space and line-break-only links", () => {
    expect(unwrapEmptyLinks('a<a href="/x"></a>b<a href="/y">&nbsp;</a>c<A HREF="/z"><br></A>d')).toBe("ab&nbsp;c<br>d");
  });
  it("leaves links with words, pictures or their own name alone", () => {
    const html = '<a href="/a">Shop</a><a href="/b"><img src="c.jpg" alt="Cover"></a><a href="/d" aria-label="Instagram"> </a>';
    expect(unwrapEmptyLinks(html)).toBe(html);
  });
  it("returns text without links unchanged", () => {
    expect(unwrapEmptyLinks("<p>Hello</p>")).toBe("<p>Hello</p>");
  });
});
