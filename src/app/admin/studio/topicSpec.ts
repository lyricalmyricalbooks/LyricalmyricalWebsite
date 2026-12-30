// How a topic is written down (settingTopics.ts for a picked part, styleTopics.ts for Theme settings).
export type TopicIcon = "photo" | "letters" | "price" | "lines" | "button" | "tag" | "soldOut" | "card" | "colour" | "space" | "edges" | "eye" | "layout" | "phone" | "link" | "menu" | "clock" | "mail" | "box" | "star" | "move" | "code" | "search" | "words" | "inside" | "reuse" | "order" | "logo" | "list" | "hidden";
/** `keys` are "key=Short name": inside its topic a setting needs only a short name. `on` is a switch that opens the rest. */
export type TopicSet = { title?: string; on?: string; keys: string[] };
export type TopicSpec = { id: string; title: string; icon: TopicIcon; sets: TopicSet[] };

export const set = (title: string, ...keys: string[]): TopicSet => ({ title: title || undefined, keys });
export const sw = (on: string, ...keys: string[]): TopicSet => ({ on, keys });
export const topic = (id: string, title: string, icon: TopicIcon, ...sets: TopicSet[]): TopicSpec => ({ id, title, icon, sets });

/** "key=Short name" as its two halves. */
export const cut = (entry: string) => { const at = entry.indexOf("="); return at < 0 ? { key: entry } : { key: entry.slice(0, at), name: entry.slice(at + 1) }; };
export const keysOf = (spec: TopicSpec) => spec.sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.keys]).map(e => cut(e).key);
