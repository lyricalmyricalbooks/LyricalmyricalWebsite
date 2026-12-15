/**
 * Rich text from the page editor can keep a link wrapped around nothing but a space
 * (`<a href="…"> </a>`, left behind when linked words are retyped). Screen readers announce
 * it as a link with no name, and it can't be seen or clicked. This keeps the space and drops
 * the empty link; links with words, a picture or their own aria-label are untouched. The saved
 * text is never changed, only what the page shows.
 */
const EMPTY_LINK = /<a\b(?![^>]*\baria-label=)[^>]*>((?:\s|&nbsp;|<br\s*\/?>)*)<\/a>/gi;
const DIRECT_PROTOCOL_LINK = /<a\b([^>]*\bhref\s*=\s*(?:"(?:mailto:|tel:)[^"]*"|'(?:mailto:|tel:)[^']*')[^>]*)>/gi;

export function unwrapEmptyLinks(html: string): string {
  let out = /<\/a>/i.test(html) ? html.replace(EMPTY_LINK, "$1") : html;
  if (/<a\b/i.test(out)) {
    out = out.replace(DIRECT_PROTOCOL_LINK, (_match, attrs) =>
      `<a${attrs.replace(/\s+(?:target|rel)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")}>`,
    );
  }
  return out;
}
