// Look › Typography › Your own font (30 December 2026): add the font files a shop bought or had made, see
// them, and put them on the headings or everything else. Every font list in the designer then offers them by name.
import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { ownFonts, type OwnFont } from "../../features/site/ownFonts";
import { addFontFiles, closestWeight, FONT_ACCEPT, FontProblem, openFontFile, removeOwnFont, WEIGHT_NAMES, weightName } from "./fontFile";
import { uploadErrorMessage, uploadStudioFont } from "./mediaUpload";
import { writeDesignValue } from "../../features/site/designModel";

type Change = (fn: (d: any) => any, meta: { label: string }) => void;

export const headingsIn = (d: any, font: OwnFont) => writeDesignValue(writeDesignValue(d, "headingFont", font.name), "headingWeight", closestWeight(font, Number(d?.headingWeight) || 800));
/** `font` names one font for the whole website and would win over the reading font, so it moves along when it is set. */
export const textIn = (d: any, font: OwnFont) => { const next = writeDesignValue(d, "bodyFont", font.name); return d?.font ? writeDesignValue(next, "font", font.name) : next; };

export function StudioOwnFonts({ design, change }: { design: any; change: Change }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState("");
  const fonts = ownFonts(design), text = design?.font || design?.bodyFont;

  const add = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true); setProblem("");
    const added: Parameters<typeof addFontFiles>[1] = [], problems: string[] = [];
    for (const file of files) {
      try { const facts = await openFontFile(file); added.push({ ...facts, url: await uploadStudioFont(file), file: file.name }); }
      catch (error) { problems.push(error instanceof FontProblem ? error.message : uploadErrorMessage(error)); }
    }
    if (added.length) change(d => addFontFiles(d, added), { label: "Add your own font" });
    setProblem([...new Set(problems)].join(" "));
    setBusy(false);
  };

  return <section className="studio-own-fonts" aria-labelledby="studio-own-fonts-title">
    <h3 id="studio-own-fonts-title">Your own font</h3>
    {fonts.map(font => {
      const name = font.name;
      return <article key={name} data-own-font={name}>
        <div className="studio-own-font-top">
          <strong style={{ fontFamily: `"${name}"`, fontWeight: closestWeight(font, 400) }}>{name.replace(/ \(yours\)$/, "")}</strong>
          <button type="button" className="studio-field-picker-icon" aria-label={`Remove ${name}`} onClick={() => change(d => removeOwnFont(d, name), { label: `Remove ${name}` })}><X size={14} aria-hidden /></button>
        </div>
        <div className="studio-segments" role="group" aria-label={`Where ${name} is used`}>
          <button type="button" aria-pressed={design?.headingFont === name} onClick={() => change(d => headingsIn(d, font), { label: `${name} for headings` })}>Headings</button>
          <button type="button" aria-pressed={text === name} onClick={() => change(d => textIn(d, font), { label: `${name} for everything else` })}>Everything else</button>
        </div>
        <ul>{font.files.map(f => <li key={f.url}>
          <span title={f.file}>{f.file || "Font file"}</span>
          {f.weight.includes(" ") ? <small>{weightName(f.weight, f.italic)}</small>
            : <select aria-label={`How bold ${f.file || name} is`} value={f.weight} onChange={e => { const weight = e.target.value; change(d => ({ ...d, ownFonts: d.ownFonts.map((o: OwnFont) => o.name !== name ? o : { ...o, files: o.files.map(x => x.url === f.url ? { ...x, weight } : x) }) }), { label: `${name}: ${weightName(weight, f.italic)}` }); }}>
              {(WEIGHT_NAMES.some(([w]) => w === f.weight) ? WEIGHT_NAMES : [[f.weight, ""], ...WEIGHT_NAMES]).map(([w]) => <option key={w} value={w}>{weightName(w, f.italic)}</option>)}
            </select>}
        </li>)}</ul>
      </article>;
    })}
    <button type="button" className="studio-own-font-add" disabled={busy} onClick={() => input.current?.click()}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void add([...e.dataTransfer.files]); }}>
      <Upload size={16} aria-hidden /> {busy ? "Adding…" : fonts.length ? "Add more files" : "Add a font file"}
    </button>
    <input ref={input} type="file" hidden multiple accept={FONT_ACCEPT} aria-label="Your own font files" onChange={e => { const files = [...(e.target.files || [])]; e.target.value = ""; void add(files); }} />
    {problem ? <p className="studio-look-note" role="alert">{problem}</p>
      : <p className="studio-look-note">{fonts.length ? "Add its bold and italic files too and they join the same font." : "A font you bought or had made. Check that it may be used on a website."}</p>}
  </section>;
}
