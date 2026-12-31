// One group of Text & labels (31 December 2026): a short list of the things its words belong to, and a thing's own page with
// its words under small headings. The lists and the short names are worked out in wordTopics.ts; a word itself is always
// drawn by StudioCopyField, so every word keeps its reset, its hint and Rewrite with AI.
import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { CopyField } from "../../features/site/storeCopySchema";
import { splitFieldLabel } from "./fieldLabel";
import { changedCopyCount } from "./settingsMap";
import { SampleNote, samplesForKeys } from "./settingSamples";
import { TopicRow } from "./StudioTopics";
import { isReadAloud, textSubsectionsFor, wordSets, wordsHint, type WordSet } from "./wordTopics";

type Focus = { key: string; nonce: number } | null | undefined;
type Group = { group: string; fields: CopyField[] };

/** Words only a screen reader says wait at the bottom, folded: nobody sees them on the page. */
function ReadAloud({ set, alone, focus, draw }: { set: WordSet<CopyField>; /** Nothing else is in the list, so it never folds. */ alone: boolean; focus: Focus; draw: (set: WordSet<CopyField>) => ReactNode }) {
  const [on, setOn] = useState(false), open = alone || on;
  useEffect(() => { if (focus && set.words.some(w => w.field.key === focus.key)) setOn(true); }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="studio-topic-set studio-read-aloud" data-read-aloud>
    {!alone && <button type="button" aria-expanded={open} onClick={() => setOn(!open)}>
      <span><b>Read aloud</b><small>{set.words.length === 1 ? "1 word" : `${set.words.length} words`} not shown on the page</small></span>
      {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
    </button>}
    {open && <><p className="studio-hint">Shoppers who can’t see the page hear these from a screen reader.</p><div className="studio-topic-fields">{draw(set)}</div></>}
  </section>;
}

/** One thing's words. */
export function WordPage({ group, topic, focus, renderWord }: { group: Group; topic: string; focus: Focus; renderWord: (field: CopyField, name?: string) => ReactNode }) {
  const lists = textSubsectionsFor(group), list = lists.find(l => l.title === topic) || lists[0];
  const sets = wordSets(list.fields, list.title), samples = samplesForKeys(list.fields.map(f => f.key));
  const draw = (set: WordSet<CopyField>) => set.words.map(word => renderWord(word.field, word.name));
  return <div className="studio-topic studio-words-page" data-words-topic={list.title || group.group}>
    {samples && <SampleNote choices={samples} />}
    {sets.map((set, i) => set.aloud ? <ReadAloud key="aloud" set={set} alone={sets.length === 1} focus={focus} draw={draw} />
      : <section key={set.title || i} className="studio-topic-set">{set.title && <h3>{set.title}</h3>}<div className="studio-topic-fields">{draw(set)}</div></section>)}
  </div>;
}

/** The things a group's words belong to, each hinted with the words shoppers read there now. */
export function WordTopics({ group, onTopic, design, shown }: { group: Group; onTopic: (title: string) => void; design: any; /** The word as shoppers read it now. */ shown: (key: string) => string }) {
  const lists = textSubsectionsFor(group);
  return <div className="studio-topics" role="group" aria-label={group.group}>{lists.map((l, i) => {
    const seen = l.fields.filter(f => !isReadAloud(f.label)), from = seen.length ? seen : l.fields;
    const names = wordSets(from, l.title).flatMap(s => s.title ? [s.title] : s.words.map(x => x.name || splitFieldLabel(x.field.label).title));
    return <section key={l.title}>
      {l.band && l.band !== lists[i - 1]?.band && <h3 className="studio-topics-band">{l.band}</h3>}
      <TopicRow onClick={() => onTopic(l.title)} page={{ id: l.title, title: l.title, icon: l.icon, hint: wordsHint(from.map(f => shown(f.key))) || names.slice(0, 2).join(", "), changed: changedCopyCount(l.fields, design) }} />
    </section>;
  })}</div>;
}
