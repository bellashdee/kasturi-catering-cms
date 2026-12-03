import type { LayoutDoc } from "./layout";
import { createZip } from "./zip";

const esc = (t: string) =>
  t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const col = (i: number) => String.fromCharCode(65 + i);

/** A real Excel file (.xlsx) with the document laid out as a sheet: header, details, the table, the sign-off. No formulas: nothing is calculated. */
export function buildXlsx(d: LayoutDoc): Uint8Array {
  type C = { v: string; s?: number };
  const rows: C[][] = [];
  const add = (...cells: C[]) => rows.push(cells);
  add({ v: d.brand.name, s: 1 });
  if (d.brand.registrationNo) add({ v: `Company No: ${d.brand.registrationNo}` });
  for (const l of d.brand.addressLines) add({ v: l });
  if (d.brand.contactLine) add({ v: d.brand.contactLine });
  add();
  add({ v: d.title, s: 1 });
  if (d.refLine) add({ v: d.refLine });
  for (const [k, val] of d.meta) add({ v: k, s: 2 }, { v: val });
  for (const b of d.blocks) {
    add();
    if (b.t === "panel") {
      if (b.heads) add(...b.heads.map((h) => ({ v: h.text, s: 3 })));
      add(...b.cells.map((c) => ({ v: c.map((p) => p.text).join("\n"), s: 4 })));
    } else if (b.t === "items") {
      add(...b.head.map((h) => ({ v: h, s: 3 })));
      for (const r of b.rows) add(...r.map((c, i) => ({ v: c.map((p) => p.text).join("\n"), s: b.align[i] === "r" ? 5 : 4 })));
    } else if (b.t === "sigline") {
      add(...b.boxes.map((bx) => ({ v: bx.label, s: 3 })));
      const n = Math.max(...b.boxes.map((bx) => bx.lines.length));
      for (let i = 0; i < n; i++) add(...b.boxes.map((bx) => ({ v: bx.lines[i] ?? "", s: 4 })));
    } else if (b.t === "kv") {
      if (b.title) add({ v: b.title.toUpperCase(), s: 1 });
      for (const [k, val] of b.rows) add({ v: k, s: 2 }, { v: val });
    } else if (b.t === "table") {
      if (b.title) add({ v: b.title.toUpperCase(), s: 1 });
      add(...b.head.map((h) => ({ v: h, s: 3 })));
      for (const r of b.rows) add(...r.map((c, i) => ({ v: c, s: b.align[i] === "r" ? 5 : 4 })));
    } else if (b.t === "text") {
      add({ v: b.title.toUpperCase(), s: 1 });
      add({ v: b.body, s: 4 });
    } else {
      add(...b.boxes.map((bx) => ({ v: bx.label, s: 3 })));
      const n = Math.max(...b.boxes.map((bx) => bx.lines.length));
      for (let i = 0; i < n; i++) add(...b.boxes.map((bx) => ({ v: bx.lines[i] ?? "", s: 4 })));
    }
  }
  if (d.footer) {
    add();
    add({ v: d.footer });
  }
  add({ v: `${d.number} | ${d.title} | Version ${d.version}` });
  const sheetRows = rows
    .map((r, i) => `<row r="${i + 1}">${r.map((c, j) => (c.v === "" && !c.s ? "" : `<c r="${col(j)}${i + 1}" t="inlineStr"${c.s ? ` s="${c.s}"` : ""}><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`)).join("")}</row>`)
    .join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="52" customWidth="1"/><col min="3" max="3" width="22" customWidth="1"/><col min="4" max="4" width="14" customWidth="1"/><col min="5" max="5" width="28" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE5E7EB"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FF9CA3AF"/></left><right style="thin"><color rgb="FF9CA3AF"/></right><top style="thin"><color rgb="FF9CA3AF"/></top><bottom style="thin"><color rgb="FF9CA3AF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment horizontal="right" vertical="top"/></xf></cellXfs></styleSheet>`;
  return createZip([
    { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(d.title.slice(0, 28))}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: styles },
    { name: "xl/worksheets/sheet1.xml", data: sheet },
  ]);
}
