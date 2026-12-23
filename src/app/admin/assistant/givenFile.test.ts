// @vitest-environment jsdom
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readGivenFile } from "./givenFile";

/** The smallest zip a reader accepts; `packed` alternates so both kinds are read. */
function zip(files: Record<string, string>): Uint8Array<ArrayBuffer> {
  const bodies: Buffer[] = [], list: Buffer[] = [];
  let at = 0;
  Object.entries(files).forEach(([name, text], i) => {
    const raw = Buffer.from(text), packed = i % 2 === 0, data = packed ? deflateRawSync(raw) : raw;
    const head = Buffer.alloc(30), entry = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(packed ? 8 : 0, 8); head.writeUInt16LE(name.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(packed ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42);
    bodies.push(head, Buffer.from(name), data); list.push(entry, Buffer.from(name));
    at += 30 + name.length + data.length;
  });
  const end = Buffer.alloc(22), index = Buffer.concat(list);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(list.length / 2, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...bodies, index, end]));
}
const file = (name: string, data: Uint8Array<ArrayBuffer> | string) => { const f = new File([data], name); const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data; return Object.assign(f, { arrayBuffer: async () => bytes.slice().buffer }); };
const book = (rows: string) => zip({
  "xl/workbook.xml": `<workbook xmlns="m" xmlns:r="rel"><sheets><sheet name="Old" sheetId="1" state="hidden" r:id="rId1"/><sheet name="Prices" sheetId="2" state="visible" r:id="rId2"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `<Relationships xmlns="p"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>`,
  "xl/sharedStrings.xml": `<sst xmlns="m"><si><t>Title</t></si><si><r><t>Fog </t></r><r><t>Zine</t></r></si><si><t>Price</t></si><si><t>From</t></si><si><t>Email</t></si></sst>`,
  "xl/styles.xml": `<styleSheet xmlns="m"><numFmts><numFmt numFmtId="170" formatCode="d mmm yyyy"/><numFmt numFmtId="171" formatCode="[Red]0.00"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="170"/><xf numFmtId="171"/></cellXfs></styleSheet>`,
  "xl/worksheets/sheet1.xml": `<worksheet xmlns="m"><sheetData><row><c r="A1"><v>1</v></c></row></sheetData></worksheet>`,
  "xl/worksheets/sheet2.xml": `<worksheet xmlns="m"><sheetData>${rows}</sheetData></worksheet>`,
});

describe("a file given to the Assistant", () => {
  it("reads the first sheet on show: words, prices and dates, with an empty cell kept in its place", async () => {
    const given = await readGivenFile(file("Prices.xlsx", book(
      `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>2</v></c><c r="C1" t="s"><v>3</v></c><c r="D1" t="s"><v>4</v></c></row>`
      + `<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="2" t="n"><v>18.100000000000001</v></c><c r="C2" s="1"><v>46391</v></c><c r="D2" t="inlineStr"><is><t>ada@example.com</t></is></c></row>`
      + `<row r="3"><c r="A3" t="str"><v>Tote</v></c><c r="C3" s="1"><v>46391</v></c></row>`)));
    expect(given).toMatchObject({ name: "Prices.xlsx", head: "Title\tPrice\tFrom", lines: ["Fog Zine\t18.1\t2027-01-04", "Tote\t\t2027-01-04"], left: ["Email"] });
  });
  it("reads a CSV and a saved message", async () => {
    expect((await readGivenFile(file("a.csv", "Title;Copies\n\"Salt; Roads\";3"))).lines).toEqual(["Salt; Roads\t3"]);
    expect((await readGivenFile(file("a.txt", "20 copies came in.\nCall 416-555-0199"))).lines).toEqual(["20 copies came in.", "Call [number]"]);
  });
  it("says in plain words what it can't open", async () => {
    await expect(readGivenFile(file("a.xls", "x"))).rejects.toThrow("Save it as .xlsx");
    await expect(readGivenFile(file("a.pdf", "x"))).rejects.toThrow("paste them here");
    await expect(readGivenFile(file("a.xlsx", "not a zip at all, just words"))).rejects.toThrow("couldn't be opened");
    await expect(readGivenFile(file("a.csv", " \n"))).rejects.toThrow("nothing to read");
  });
});
