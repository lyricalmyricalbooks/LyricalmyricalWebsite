// The panel behind a part made of pieces (Studio › Shop page › Books, Book page › Photos and buying, …): the way back, the
// title, what the caller draws, and the rest of the piece's settings listed by thing. Which settings: pieceTabs.ts.
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import type { CopyField } from "../../features/site/storeCopySchema";
import type { PickedField } from "./elementCatalog";
import { SampleNote, type SampleChoice } from "./settingSamples";
import { topicsFor } from "./settingTopics";
import { StudioCopyField } from "./StudioCopyField";
import { SettingValues, TopicHead, TopicList, topicPages, type TopicPage } from "./StudioTopics";

/** A choice between a few short words, all in sight. */
export const PiecePills = <T extends string | number>({ label, group, options, value, onPick }: { label: string; group: string; options: readonly { id: T; label: string }[]; value: T | null; onPick: (id: T) => void }) =>
  <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;

export function PiecePanel({ hook, viewKey, title, up, back, words = [], more = [], pages = [], samples, design, settings, renderField, onCopy, children }: {
  /** The part's own data attribute, saying which view is open. */
  hook: Record<string, string>;
  /** Changes with the piece: its lists start closed and at the top. */
  viewKey: string; title: string;
  /** Inside the part: back to it. Without it `back` leads out of the part. */
  up?: { label: string; onClick: () => void }; back: { label: string; onClick: () => void };
  words?: CopyField[]; more?: PickedField[];
  /** The caller's own rows, after the settings. */
  pages?: TopicPage[];
  /** What the preview shows while this piece is open, when only some books have it. */
  samples?: SampleChoice[];
  design: any; settings?: any; renderField: (picked: PickedField) => ReactNode; onCopy: (key: string, value: string | undefined) => void;
  children: ReactNode;
}) {
  const [topic, setTopic] = useState<string | null>(null), body = useRef<HTMLDivElement>(null), now = useContext(SettingValues);
  useEffect(() => { setTopic(null); }, [viewKey]);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [viewKey, topic]);
  const topics: TopicPage[] = [
    ...(words.length ? [{ id: "words", title: "Words", icon: "words" as const, hint: words.length === 1 ? "One place to type" : `${words.length} places to type`, changed: words.filter(f => typeof design.copy?.[f.key] === "string").length,
      render: () => <div className="studio-part-words">{words.map(f => <StudioCopyField key={f.key} field={f} design={design} settings={settings} onChange={value => onCopy(f.key, value)} />)}</div> }] : []),
    ...topicPages(topicsFor(more), renderField, now?.changed, undefined, !samples),
    ...pages,
  ];
  const page = topics.find(x => x.id === topic);
  const head = page ? <TopicHead back={title} title={page.title} onBack={() => setTopic(null)} />
    : up ? <TopicHead back={up.label} title={title} onBack={up.onClick} />
    : <header className="studio-inspector-head"><div>
      <button type="button" className="studio-back" onClick={back.onClick} aria-label={`Back to ${back.label}`}><ArrowLeft size={14} aria-hidden="true" /> {back.label}</button>
      <h2>{title}</h2>
    </div></header>;
  return <aside className="studio-inspector studio-element-inspector" aria-label={title} tabIndex={-1} {...hook}>
    {head}
    <div className="studio-inspector-body" ref={body}>
      {samples && <SampleNote key={viewKey} choices={samples} />}
      {page ? page.render() : <>
        {children}
        {topics.length > 0 && <><h3 className="studio-part-sub">More</h3><TopicList pages={topics} onOpen={setTopic} label={`More about ${title}`} /></>}
      </>}
    </div>
  </aside>;
}
