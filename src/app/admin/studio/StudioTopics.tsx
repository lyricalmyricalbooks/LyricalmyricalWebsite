// Settings by thing (30 December 2026), for the new screen: a short list of the things in a part or a category (Photo,
// Price, Sold out), each opening on its own page with one way back. Which setting belongs to which thing is styleTopics.ts
// and settingTopics.ts; the settings themselves are the editor's own, so changes, resets and undo are the same everywhere.
import { createContext, useContext, type ReactNode } from "react";
import {
  AlignLeft, ArrowLeft, Blend, ChevronRight, Clock, Code2, Component, Copy, Eye, EyeOff, Frame, Image, Layers, LayoutTemplate, Link2, List, ListOrdered, Mail, Menu, MousePointerClick, MoveVertical,
  Palette, PenLine, Search, Smartphone, Sparkles, SquareDashed, Star, Tag, TagsIcon, Type, type LucideIcon,
} from "lucide-react";
import { partFieldLabel, splitFieldLabel } from "./fieldLabel";
import { AdminLink } from "./AdminLink";
import { SampleNote, samplesForKeys } from "./settingSamples";
import type { DrawnTopic } from "./settingTopics";
import type { TopicIcon } from "./topicSpec";
import type { PickedField } from "./elementCatalog";

const ICONS: Record<TopicIcon, LucideIcon> = {
  photo: Image, letters: Type, price: Tag, lines: AlignLeft, button: MousePointerClick, tag: TagsIcon, soldOut: SquareDashed, card: Layers, colour: Palette, space: MoveVertical, edges: Frame,
  eye: Eye, layout: LayoutTemplate, phone: Smartphone, link: Link2, menu: Menu, clock: Clock, mail: Mail, box: SquareDashed, star: Star, move: Sparkles, code: Code2, search: Search, words: PenLine, inside: Component, reuse: Copy, order: ListOrdered, logo: Blend, list: List, hidden: EyeOff,
};

/** A topic's own picture, also for the right-click menu. */
export const TopicMark = ({ icon, size = 18 }: { icon?: TopicIcon; size?: number }) => { const Icon = ICONS[icon || "list"]; return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />; };

/** What a setting is worth now, and whether the owner changed it. Given by the editor; without it every row shows. */
export type SettingValuesNow = { value: (picked: PickedField) => unknown; changed: (picked: PickedField) => boolean };
export const SettingValues = createContext<SettingValuesNow | null>(null);

export type TopicPage = { id: string; title: string; icon?: TopicIcon; hint?: string; /** Settings in it the owner has changed. */ changed?: number; render: () => ReactNode };

/** One thing in the list: its picture, its name, what is in it. */
export function TopicRow({ page, onClick }: { page: Omit<TopicPage, "render">; onClick: () => void }) {
  return <button type="button" className="studio-topic-row" data-topic={page.id} onClick={onClick}>
    <span className="studio-topic-icon"><TopicMark icon={page.icon} /></span>
    <span className="studio-topic-name"><strong>{page.title}</strong>{page.hint && <small>{page.hint}</small>}</span>
    {page.changed ? <span className="studio-topic-changed" title={`${page.changed} changed by you`}>{page.changed}<span className="rp-sr-only"> changed by you</span></span> : null}
    <ChevronRight size={16} aria-hidden="true" />
  </button>;
}

export const TopicList = ({ pages, onOpen, label }: { pages: TopicPage[]; onOpen: (id: string) => void; label: string }) =>
  <div className="studio-topics" role="group" aria-label={label}>{pages.map(p => <TopicRow key={p.id} page={p} onClick={() => onOpen(p.id)} />)}</div>;

/** The top of an open topic: the one way back and its name. */
export const TopicHead = ({ back, title, onBack }: { back: string; title: string; onBack: () => void }) =>
  <header className="studio-inspector-head" data-topic-head><div>
    <button type="button" className="studio-back" onClick={onBack} aria-label={`Back to ${back}`}><ArrowLeft size={14} aria-hidden="true" /> {back}</button>
    <h2>{title}</h2>
  </div></header>;

/** One topic's settings in small titled lists. A switch's own settings show while it is on. */
export function TopicSettings({ topic, renderField, showKey }: { topic: DrawnTopic; renderField: (picked: PickedField) => ReactNode; /** Shown even while its switch is off (Find went to it). */ showKey?: string }) {
  const now = useContext(SettingValues);
  return <div className="studio-topic" data-topic-page={topic.id}>{topic.sets.map((s, i) => {
    const on = !s.on || !now || Boolean(now.value(s.on)) || s.fields.some(x => x.field.key === showKey);
    return <div key={s.title || s.on?.field.key || i} className="studio-topic-set">
      {s.title && <h3>{s.title}</h3>}
      {s.on && renderField(s.on)}
      {on && s.fields.length > 0 && <div className={s.on ? "studio-topic-inner" : "studio-topic-fields"}>{s.fields.map(renderField)}</div>}
    </div>;
  })}</div>;
}

export const sayField = (x: PickedField) => x.field.short || splitFieldLabel(partFieldLabel(x.field.label)).title;

/** The line under a topic's name: the first few things in it, in its own short names. Whole names only, never cut off. */
export function topicHint(topic: DrawnTopic, name: (picked: PickedField) => string = sayField): string {
  const said = [...new Set(topic.sets.flatMap(s => s.on ? [name(s.on)] : s.title && topic.sets.length > 1 ? [s.title] : s.fields.map(name)))]
    .map((s, i) => (i && !/^[“"A-Z]{2}|^[“"]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s));
  if (said.length === 1 && said[0] === topic.title) return "On or off";
  let n = said.length; while (n > 1 && said.slice(0, n).join(", ").length > 34) n--;
  return said.slice(0, n).join(", ");
}

/** Topics as pages of the list, with how many of their settings the owner changed. */
export const topicPages = (topics: DrawnTopic[], renderField: (picked: PickedField) => ReactNode, changed?: (picked: PickedField) => boolean, showKey?: string, /** False where the panel already shows a sample of its own. */ withSample = true): TopicPage[] =>
  topics.map(t => ({ id: t.id, title: t.title, icon: t.icon, hint: topicHint(t), changed: changed ? t.fields.filter(changed).length : 0,
    render: () => { const samples = withSample ? samplesForKeys(t.fields.map(x => x.field.key)) : undefined; return <>{samples && <SampleNote key={t.id} choices={samples} />}<TopicSettings topic={t} renderField={renderField} showKey={showKey} /><AdminLink fields={t.fields} /></>; } }));

/** The topic holding a setting (where Find lands). */
export const topicWith = (topics: DrawnTopic[], key?: string) => (key ? topics.find(t => t.fields.some(x => x.field.key === key))?.id : undefined);
