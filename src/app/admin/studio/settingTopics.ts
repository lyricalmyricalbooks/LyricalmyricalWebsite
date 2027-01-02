// Settings sorted by the thing they change. A part's settings used to be sorted by kind (style, layout, visibility), so
// everything about "Sold out" was in three lists. Now a part has topics named after what an owner sees: Photo, Name, Price,
// Sold out. Inside a topic a switch comes first, and what only matters while it is on shows under it. Nothing is ever left
// out: a setting no topic names goes to a plain one by its kind (settingTopics.test.ts). Pure; drawn by StudioTopics.tsx.
import type { SettingAddress } from "../../lib/studioLocation";
import type { PickedField } from "./elementCatalog";
import { sectionStyleFields } from "./sectionStyleSchema";
import { STYLE_TOPICS } from "./styleTopics";
import { cut, keysOf, set, sw, topic, type TopicIcon, type TopicSpec } from "./topicSpec";

/** A section's look (sectionStyleSchema.ts). Its colour set is picked from pictures at the top of the panel (StudioColourChoice.tsx). Its words, spacing and phone settings have pages of their own (StudioInspector.tsx). */
export const SECTION_TOPICS: TopicSpec[] = [
  topic("background", "Background", "photo",
    set("Colour", "bgColor=Colour"), set("Two colours", "bgGradientFrom=From", "bgGradientTo=To", "bgGradientDir=Direction"),
    set("Picture", "bgImageUrl=Picture", "bgImageSize=Size", "bgImagePosition=What stays in view", "parallax=Drifts while scrolling")),
  topic("letters", "Letters", "letters",
    set("Heading", "headingFontOverride=Font", "headingSize=Size", "headingWeight=Thickness", "headingColor=Colour", "headingGradientFrom=Two colours, from", "headingGradientTo=Two colours, to"),
    set("Other words", "bodyFontOverride=Font", "bodyColor=Colour"), set("All of them", "textTransform=Capitals", "letterSpacingOverride=Space between letters", "lineHeightOverride=Space between lines")),
  topic("buttons", "Buttons", "button", set("", "btnStyle=Style", "btnBg=Background", "btnText=Words", "btnRadius=Round corners", "btnUppercase=Capitals", "btnMagnetic=Follows the mouse")),
  topic("boxes", "Boxes, outline and shadow", "card",
    set("Boxes in it", "boxColor=Background", "raisedBoxColor=Raised boxes", "lineColor=Lines"), set("Around it", "cornerRadius=Round corners", "boxShadow=Shadow", "backdropBlur=Blur what is behind")),
  topic("shape", "Shape", "edges",
    set("Edges", "shapeDividerTop=Shape at the top", "shapeDividerTopColor=Its colour", "shapeDividerBottom=Shape at the bottom", "shapeDividerBottomColor=Its colour"),
    set("Finishing touches", "titleLook=Title look", "edgeShape=Bottom edge", "dotGround=Dotted background", "photoTouch=Around the photos", "touchInk=Second colour", "photoFrame=Photo shape", "photoHang=Photo hangs over the next part", "overlapAbove=Sits over the part above")),
  topic("move", "Movement", "move",
    set("As it appears", "animation=The whole part", "revealBlocks=One thing after another", "staggerStep=Wait between them", "motionDuration=How long it takes", "motionDelay=Wait before it starts"),
    set("When pointed at", "hoverEffect=The whole part", "blockHover=Things in it"), sw("sticky=Stays in sight while scrolling", "stickyTop=Distance from the top"), set("", "motionOffOnPhones=No movement on phones")),
];

/** A section's other pages: no look settings of the usual kind (StudioInspector.tsx draws them). */
export const SECTION_PAGES = {
  space: { title: "Space and width", icon: "space", hint: "Above, below, how wide" }, phones: { title: "Phones and tablets", icon: "phone", hint: "Fit it, letters, hide it" },
  sometimes: { title: "Show it only sometimes", icon: "clock", hint: "Between two dates" }, code: { title: "Your own code", icon: "code", hint: "For a web designer" },
} as const satisfies Record<string, { title: string; icon: TopicIcon; hint: string }>;
export const CODE_GROUP = "Custom code (advanced)";
/** A section's settings have no Theme settings category; the topic lists only need one to be there. */
export const sectionLook = (schemes: any[]): PickedField[] => sectionStyleFields(schemes).filter(f => f.tab === "style" && f.group !== CODE_GROUP && f.key !== "colorSchemeId")
  .map(field => ({ group: { id: "section", title: "Section", fields: [] } as unknown as PickedField["group"], field: field as unknown as PickedField["field"] }));
/** Every page of a section's settings, for the right-click menu. */
export const sectionTopicList = (schemes: any[]): { id: string; title: string; icon: TopicIcon }[] =>
  [...topicsFor(sectionLook(schemes), SECTION_TOPICS), ...Object.entries(SECTION_PAGES).map(([id, x]) => ({ id, title: x.title, icon: x.icon }))];

/** The box around one thing on the page (storefrontRegions.ts): the same few topics whatever the thing is. Keys are the end of
 *  the setting's address; a phone's or tablet's own value has the same name, because the panel shows one size at a time. */
const REGION_TOPICS: TopicSpec[] = [
  topic("region-show", "Show it", "eye", set("", "Visible=Show it")),
  topic("region-colours", "Colours", "colour", set("", "Background=Background", "Color=Words")),
  topic("region-letters", "Letters", "letters", set("", "Font=Font", "Size=Size", "Weight=Thickness", "LineHeight=Space between lines", "LetterSpacing=Space between letters", "Case=Capitals", "Align=Lines up")),
  topic("region-photo", "Photo", "photo", set("", "ImageFit=How it fills the space", "ImagePositionX=Keep in view, across", "ImagePositionY=Keep in view, down")),
  topic("region-edges", "Outline and corners", "edges", set("", "Border=Outline colour", "BorderWidth=Outline thickness", "Radius=Round corners")),
  topic("region-space", "Space around it", "space",
    set("Inside", "Padding=All sides", "PaddingTop=Top", "PaddingBottom=Bottom", "PaddingLeft=Left", "PaddingRight=Right"), set("Outside", "MarginTop=Top", "MarginBottom=Bottom", "MarginLeft=Left", "MarginRight=Right")),
  topic("region-size", "Size", "layout", set("", "Width=Widest it gets", "ElementWidth=Width", "Height=Height", "Columns=Columns", "Gap=Space between things in it")),
];
const REGION_KEY = new RegExp(`(${REGION_TOPICS.flatMap(t => t.sets.flatMap(s => s.keys)).map(k => k.split("=")[0]).sort((a, b) => b.length - a.length).join("|")})$`);
const address = (key: string) => (key.startsWith("regions.") ? `regions:${REGION_KEY.exec(key)?.[1] || key}` : key);

/** Where a setting no topic names goes: by its kind, in plain words. Region boxes and rarely opened parts live here. */
const KINDS: { id: string; title: string; icon: TopicIcon; test: (key: string, kind: string) => boolean }[] = [
  { id: "show", title: "Show or hide", icon: "eye", test: (k, kind) => kind === "toggle" && /(^(show|hide|pdpShow)[A-Z]|Visible$|Show[A-Z])/.test(k) },
  { id: "photo", title: "Photo", icon: "photo", test: k => /(Image|Photo|Thumb)/.test(k) },
  { id: "space", title: "Space and size", icon: "space", test: k => /(Padding|Margin|Gap|Spacing(?!Letter)|Width|Height|Columns|Placement|Layout|Position|PaddingY)(Top|Right|Bottom|Left|Mobile)?$/.test(k) && !/(LineHeight|BorderWidth|RuleWidth)$/.test(k) },
  { id: "edges", title: "Edges", icon: "edges", test: k => /(Radius|Border|Shadow|Outline|Rule|Divider)/.test(k) },
  { id: "letters", title: "Letters", icon: "letters", test: k => /(Font|FontSize|TextSize|TitleSize|Weight|Tracking|LetterSpacing|LineHeight|Case|Transform|Align|TextColor)$/.test(k) },
  { id: "colours", title: "Colours", icon: "colour", test: (k, kind) => kind === "color" || k.startsWith("elementSchemes.") },
];
export const MORE_SETTINGS = "More settings";
const REST = { id: "rest", title: "How it works", icon: "list" as TopicIcon };

export type DrawnSet = { title?: string; /** The switch that opens the rest. */ on?: PickedField; fields: PickedField[] };
export type DrawnTopic = { id: string; title: string; icon: TopicIcon; sets: DrawnSet[]; fields: PickedField[] };

const LIST_OF = new Map(Object.entries(STYLE_TOPICS).flatMap(([group, specs]) => specs.flatMap(spec => keysOf(spec).map(key => [`${group}:${key}`, spec] as const))));
/** The page of settings one setting is on: `checkout/ways`. */
export const settingPage = (group: string, key: string): SettingAddress | undefined => { const spec = LIST_OF.get(`${group}:${key}`); return spec && `${group}/${spec.id}`; };

/** A part's settings as topics, in order. Every field given comes back exactly once. */
export const topicsFor = (fields: PickedField[], specs: TopicSpec[] = []): DrawnTopic[] => draw(specs, fields);

/** A Theme settings category as topics; what styleTopics.ts does not name waits under "More settings". */
export function styleTopicsFor(group: PickedField["group"], fields = group.fields): DrawnTopic[] {
  return draw(STYLE_TOPICS[group.id] || [], fields.map(field => ({ group, field })), Boolean(STYLE_TOPICS[group.id]));
}

function draw(specs: TopicSpec[], fields: PickedField[], named = false): DrawnTopic[] {
  const left = new Map<string, PickedField>();
  for (const f of fields) { const at = address(f.field.key); left.set(left.has(at) ? f.field.key : at, f); }
  const take = (entry: string, from = ""): PickedField | undefined => {
    const { key, name } = cut(entry), found = left.get(from + key);
    if (!found) return undefined;
    left.delete(from + key);
    return name ? { ...found, field: { ...found.field, short: name } } : found;
  };
  const out: DrawnTopic[] = [];
  for (const [spec, from] of [...specs.map(t => [t, ""] as const), ...REGION_TOPICS.map(t => [t, "regions:"] as const)]) {
    const sets = spec.sets.map((s): DrawnSet => ({ title: s.title, on: s.on ? take(s.on, from) : undefined, fields: s.keys.map(k => take(k, from)).filter(Boolean) as PickedField[] })).filter(s => s.on || s.fields.length);
    if (sets.length) out.push({ id: spec.id, title: spec.title, icon: spec.icon, sets, fields: sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.fields]) });
  }
  if (named) {
    const more = [...left.values()];
    return more.length ? [...out, { id: "more-settings", title: MORE_SETTINGS, icon: "list", sets: [{ fields: more }], fields: more }] : out;
  }
  const rest = new Map<string, DrawnTopic>(), order: string[] = [], listed = new Map<string, TopicSpec>();
  for (const f of left.values()) {
    // The lists of Theme settings are already named after things; a part without topics of its own reads the same.
    const plain = KINDS.find(k => k.test(f.field.key, f.field.kind)) || REST, list = f.group.id === "schemes" ? undefined : LIST_OF.get(`${f.group.id}:${f.field.key}`);
    if (list) listed.set(`list-${list.id}`, list);
    const kind = list ? { id: `list-${list.id}`, title: list.title, icon: list.icon } : plain, had = rest.get(kind.id);
    if (had) { had.fields.push(f); had.sets[0].fields.push(f); }
    else { const list = [f]; order.push(kind.id); rest.set(kind.id, { id: out.some(t => t.id === kind.id) ? `${kind.id}-more` : kind.id, title: out.some(t => t.title === kind.title) ? `More: ${kind.title.toLowerCase()}` : kind.title, icon: kind.icon, sets: [{ fields: list }], fields: [...list] }); }
  }
  // Such a list also keeps its short names, and what a switch decides waits under that switch.
  for (const [id, spec] of listed) {
    const topic = rest.get(id)!, sets = draw([spec], topic.fields, true)[0].sets, fields = sets.flatMap(s => [...(s.on ? [s.on] : []), ...s.fields]);
    if (fields.length === topic.fields.length) rest.set(id, { ...topic, sets, fields });
  }
  const last = [...KINDS, REST].map(k => k.id as string);
  return [...out, ...order.sort((a, b) => last.indexOf(a) - last.indexOf(b)).map(k => rest.get(k)!)];
}
