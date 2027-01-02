// Parts for written pages, added on 2 January 2027: dates on a line, big steps, and longer text set like a book (styles/story-parts.css).
// SectionComponents.tsx passes them on, so a design finds them by name like every other section.
import { Fragment, type CSSProperties } from "react";
import { nextDate } from "../features/site/partDates";
import { Part, PartHead } from "./moreParts";
import { AnimationContainer, HTML_WORDS, bStyle, blockEditAttrs, hStyle, newTabAttrs, sampleHtml, sampleInPreview, siteHref, visibleBlocks } from "./sectionKit";
import { fb } from "./sectionFallbacks";

/** The colour that picks things out (the part's own, or the colour of the shop's buttons), and the part's own heading font for its big words. */
const mark = (settings: any) => ({
  ...(settings.markColor && { "--part-mark": settings.markColor }), ...(settings.headingFontOverride && { "--heading-font": `'${settings.headingFontOverride}', sans-serif` }),
}) as CSSProperties;
/** Names inside a part keep its heading's look, never its size. */
const nameStyle = (settings: any) => hStyle({ ...settings, headingSize: undefined });
/** The same for what stands out: a heading's own colour or blend would hide the colour that picks it out. */
const markedStyle = (settings: any) => nameStyle({ ...settings, headingColor: undefined, headingGradientFrom: undefined, headingGradientTo: undefined });
const oneOf = (value: unknown, choices: readonly string[]) => (choices.includes(String(value)) ? String(value) : choices[0]);

const MoreLink = ({ item }: { item: any }) => (item.linkUrl && item.linkText
  ? <a href={siteHref(item.linkUrl)} {...newTabAttrs(item.linkUrl)} className="fm-part-link" data-theme-field="linkText">{item.linkText}</a> : null);

/** Deadlines, fairs or a history. The soonest date that isn't over stands out, when the dates have a year to go by. */
export function DatesSection({ settings, enableAnimations }: any) {
  const dates = sampleInPreview(visibleBlocks(settings.items || []), [{ when: "Add dates as blocks", title: "What happens" }]);
  if (!dates.length) return null;
  const next = settings.markNext === false ? -1 : nextDate(dates.map((d: any) => d.when));
  return (
    <Part settings={settings} width="max-w-7xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={settings.title ?? fb("DatesSection.title")} />
        <div className="fm-words-room" style={mark(settings)}>
          <ol className="fm-dates" role="list" data-layout={oneOf(settings.layout, ["across", "down", "list"])}>
            {dates.map((d: any, i: number) => (
              <li key={d.id || i} data-next={i === next || undefined} aria-current={i === next ? "date" : undefined} {...blockEditAttrs(d, i)}>
                {d.when && <h3 className="fm-date-when" style={i === next ? markedStyle(settings) : nameStyle(settings)} data-theme-field="when">{d.when}</h3>}
                <div className="fm-date-what" style={bStyle(settings)}>
                  {d.title && <p data-theme-field="title">{d.title}</p>}
                  {d.body && <p className="fm-date-more fm-muted" data-theme-field="body">{d.body}</p>}
                  <MoreLink item={d} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </AnimationContainer>
    </Part>
  );
}

// A file name ("FirstName_LastName_Number.jpg") stays on one line. Where even a whole line is too short, it breaks after an underscore.
// Copying it copies the same words.
const breakable = (words: string) => String(words).split(/(\S*_\S*)/).map((piece, i) => i % 2
  ? <span key={i} className="inline-block max-w-full">{piece.split("_").map((bit, n) => <Fragment key={n}>{n > 0 && <>_<wbr /></>}{bit}</Fragment>)}</span> : piece);

/** Instructions. The numbers are counted from the steps that show, so moving or hiding one renumbers the rest. */
export function StepsSection({ settings, enableAnimations }: any) {
  const steps = sampleInPreview(visibleBlocks(settings.items || []), [{ title: "Add steps as blocks", body: "Say what to do." }]);
  if (!steps.length) return null;
  return (
    <Part settings={settings} width="max-w-7xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={settings.title ?? fb("StepsSection.title")} />
        <div className="fm-words-room" style={mark(settings)}>
          <ol className="fm-steps" role="list" data-layout={oneOf(settings.layout, ["across", "rows", "cards"])} data-many={steps.length > 5 || undefined}
            style={{ "--steps": Math.min(steps.length, 5) } as CSSProperties}>
            {steps.map((s: any, i: number) => (
              <li key={s.id || i} {...blockEditAttrs(s, i)}>
                <span className="fm-step-number" style={markedStyle(settings)}>{i + 1}</span>
                {s.title && <h3 className="fm-part-name" style={nameStyle(settings)} data-theme-field="title">{s.title}</h3>}
                <div className="fm-step-what" style={bStyle(settings)}>
                  {s.body && <p data-theme-field="body">{breakable(s.body)}</p>}
                  <MoreLink item={s} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </AnimationContainer>
    </Part>
  );
}

/** Longer text, set like a book. Every layout keeps the same story; the big sentence and the notes wait while theirs isn't picked. */
export function StorySection({ settings, enableAnimations }: any) {
  const layout = oneOf(settings.layout, ["columns", "quote", "notes"]);
  const html = sampleHtml(settings.html, "<p>Write your story here.</p>");
  const quote = layout === "quote" ? sampleHtml(settings.quote, "One sentence people should remember").trim() : "";
  const notes = layout === "notes" ? sampleHtml(settings.notes, "A small note").trim() : "";
  const title = settings.title ?? fb("StorySection.title");
  if (!html && !quote && !notes && !title) return null;
  return (
    <Part settings={settings} width="max-w-7xl">
      <AnimationContainer enabled={enableAnimations}>
        <PartHead settings={settings} title={title} />
        <div className="fm-words-room" style={mark(settings)}>
          <div className="fm-story" data-layout={layout} data-alone={(layout === "notes" && !notes) || undefined}>
            {quote && <p className="fm-story-quote" style={nameStyle(settings)} data-theme-field="quote">{quote}</p>}
            {html && <div className={`fm-story-text leading-[1.8] text-base ${HTML_WORDS}`} data-first-letter={settings.firstLetter !== false || undefined}
              style={bStyle(settings)} data-theme-field="html" dangerouslySetInnerHTML={{ __html: html }} />}
            {notes && <aside className="fm-story-notes" style={bStyle(settings)} data-theme-field="notes">{notes}</aside>}
          </div>
        </div>
      </AnimationContainer>
    </Part>
  );
}
