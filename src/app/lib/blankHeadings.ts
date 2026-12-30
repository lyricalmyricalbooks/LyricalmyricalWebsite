// A heading left empty in the page editor (Enter pressed in a heading style) is used as a gap. Screen readers still
// announce it as a heading with no name, so it is hidden from them; the gap it draws stays as it is.
const BLANK_HEADING = /<(h[1-6])\b([^>]*)>((?:\s|&nbsp;|\uFEFF|<br\s*\/?>|<\/?(?:strong|b|em|i|u|s|span)\b[^>]*>)*)<\/\1>/gi;

export function hideBlankHeadings(html: string): string {
  return html.replace(BLANK_HEADING, (match, tag, attrs, inner) =>
    /\saria-hidden\s*=/i.test(attrs) ? match : `<${tag}${attrs} aria-hidden="true">${inner}</${tag}>`);
}
