import { createZip } from "@/lib/opsDocs/zip";
import { nameBlocks, type Letterhead, type SummaryLine } from "@/lib/catering/eventSummary";

const esc = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Style numbers of the cellXfs in styles.xml below. */
const S = {
  LETTER_NAME: 1,
  LETTER_SMALL: 2,
  TITLE: 3,
  HEAD: 4,
  TEXT: 5,
  INT: 6,
  CENTER: 7,
  DATE: 8,
  DATE_TEXT: 9,
  MONEY: 10,
  DASH: 11,
  TOTAL_LABEL: 12,
  TOTAL_VALUE: 13,
} as const;

const HEADERS = ["No", "Name Of Event", "No of Pax", "Com", "Type of Serving", "Date Of Event", "Revenue (RM)"];
/** Column widths in characters: No, Name Of Event, No of Pax, Com, Type of Serving, Date Of Event, Revenue (RM). */
const WIDTHS = [5.5, 54, 10, 7.5, 11, 17, 16];
const NAME_CHARS = 46; // characters of the "Name Of Event" column that fit on one line

const colName = (i: number) => String.fromCharCode(65 + i);
/** Excel counts days from 1899-12-30. */
const serial = (isoDate: string) => Math.round(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000) + 25569;

export type EventSummaryXlsxInput = { letterhead: Letterhead; monthLabel: string; lines: SummaryLine[]; total: number };

/** The text of the "Name Of Event" cell: each event's customer on a line, its title under it; events of one invoice one after the other. */
export function nameCellText(line: SummaryLine): string {
  return nameBlocks(line).map((b) => [b.customer, b.title].filter(Boolean).join("\n")).join("\n");
}

/**
 * The Event Summary as an Excel file (.xlsx), laid out like the printed AutoCount summary: letterhead, title, the seven columns, and TOTAL REVENUE (RM)
 * as a SUM of the Revenue column. Amounts are numbers with two decimals ("-" where none was entered); the date is shown once for consecutive lines of
 * the same date (a merged cell, as in the PDF); long names wrap in their cell.
 */
export function buildEventSummaryXlsx(input: EventSummaryXlsxInput): Uint8Array {
  const { letterhead, lines } = input;
  const rows: string[] = [];
  const merges: string[] = [];
  let r = 0;
  const cell = (c: number, style: number, kind: "s" | "n" | "f", value: string | number, cached?: number) => {
    const ref = `${colName(c)}${r}`;
    if (kind === "n") return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
    if (kind === "f") return `<c r="${ref}" s="${style}"><f>${esc(String(value))}</f><v>${cached ?? 0}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(String(value))}</t></is></c>`;
  };
  const empty = (c: number, style: number) => `<c r="${colName(c)}${r}" s="${style}"/>`;
  const row = (cells: string, height?: number) => rows.push(`<row r="${r}"${height ? ` ht="${height}" customHeight="1"` : ""}>${cells}</row>`);

  // letterhead: names, address, telephone, each across all seven columns
  r++;
  row(cell(0, S.LETTER_NAME, "s", letterhead.name || "EVENT SUMMARY") + [1, 2, 3, 4, 5, 6].map((c) => empty(c, S.LETTER_NAME)).join(""), letterhead.name.length > 46 ? 40 : 22);
  merges.push(`A${r}:G${r}`);
  if (letterhead.address) {
    r++;
    row(cell(0, S.LETTER_SMALL, "s", letterhead.address) + [1, 2, 3, 4, 5, 6].map((c) => empty(c, S.LETTER_SMALL)).join(""), 15);
    merges.push(`A${r}:G${r}`);
  }
  if (letterhead.phone) {
    r++;
    row(cell(0, S.LETTER_SMALL, "s", `TEL : ${letterhead.phone}`) + [1, 2, 3, 4, 5, 6].map((c) => empty(c, S.LETTER_SMALL)).join(""), 15);
    merges.push(`A${r}:G${r}`);
  }
  r++; // a blank row
  row("", 10);
  r++;
  row(cell(0, S.TITLE, "s", `Summary of Event ${input.monthLabel}`) + [1, 2, 3, 4, 5, 6].map((c) => empty(c, S.TITLE)).join(""), 18);
  merges.push(`A${r}:G${r}`);
  r++;
  const headRow = r;
  row(HEADERS.map((h, c) => cell(c, S.HEAD, "s", h)).join(""), 28);

  // the lines: the date once for consecutive lines of the same date
  const first = r + 1;
  let i = 0;
  while (i < lines.length) {
    let j = i;
    while (j + 1 < lines.length && lines[j + 1].dateLabel === lines[i].dateLabel) j++;
    for (let k = i; k <= j; k++) {
      const l = lines[k];
      r++;
      const text = nameCellText(l);
      const textLines = text.split("\n").reduce((n, t) => n + Math.max(1, Math.ceil(t.length / NAME_CHARS)), 0);
      const single = l.end === l.start;
      const dateCell = k === i ? (single ? cell(5, S.DATE, "n", serial(l.start)) : cell(5, S.DATE_TEXT, "s", l.dateLabel)) : empty(5, single ? S.DATE : S.DATE_TEXT);
      row(
        cell(0, S.CENTER, "n", k + 1) +
          cell(1, S.TEXT, "s", text) +
          (l.pax ? cell(2, S.INT, "n", l.pax) : cell(2, S.DASH, "s", "-")) +
          cell(3, S.CENTER, "s", l.company) +
          (l.serving ? cell(4, S.CENTER, "s", l.serving) : cell(4, S.CENTER, "s", "-")) +
          dateCell +
          (l.status !== "cancelled" && l.revenue !== null ? cell(6, S.MONEY, "n", l.revenue) : cell(6, S.DASH, "s", "-")),
        Math.max(16, textLines * 13.5 + 4),
      );
    }
    if (j > i) merges.push(`F${r - (j - i)}:F${r}`);
    i = j + 1;
  }
  const last = r;

  // TOTAL REVENUE (RM): a SUM of the Revenue column (a cancelled line shows "-" and is not counted, as on the screen)
  r++;
  row(cell(0, S.TOTAL_LABEL, "s", "TOTAL REVENUE (RM)") + [1, 2, 3, 4, 5].map((c) => empty(c, S.TOTAL_LABEL)).join("") + cell(6, S.TOTAL_VALUE, "f", lines.length > 0 ? `SUM(G${first}:G${last})` : "0", input.total), 22);
  merges.push(`A${r}:F${r}`);

  const cols = WIDTHS.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("");
  const sheet =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${rows.join("")}</sheetData><mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` +
    `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;

  const font = (extra: string, size: number, name: string) => `<font>${extra}<sz val="${size}"/><name val="${name}"/></font>`;
  const border = `<border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border>`;
  const xf = (numFmt: number, fontId: number, fillId: number, borderId: number, align: string) =>
    `<xf numFmtId="${numFmt}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
  const styles =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="d\\-mmm"/></numFmts>` +
    `<fonts count="4">${font("", 10, "Arial")}${font("<b/>", 10, "Arial")}${font("<b/>", 14, "Times New Roman")}${font("", 10, "Times New Roman")}</fonts>` +
    `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/></patternFill></fill></fills>` +
    `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${border}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="14">` +
    xf(0, 0, 0, 0, `vertical="top"`) + // 0
    xf(0, 2, 0, 0, `horizontal="center" vertical="center" wrapText="1"`) + // 1 letterhead name
    xf(0, 3, 0, 0, `horizontal="center" vertical="center"`) + // 2 address, telephone
    xf(0, 1, 0, 0, `horizontal="left" vertical="center"`) + // 3 report title
    xf(0, 1, 2, 1, `horizontal="center" vertical="center" wrapText="1"`) + // 4 column heads
    xf(0, 0, 0, 1, `horizontal="left" vertical="top" wrapText="1"`) + // 5 name of event
    xf(3, 0, 0, 1, `horizontal="right" vertical="top"`) + // 6 pax  #,##0
    xf(0, 0, 0, 1, `horizontal="center" vertical="top"`) + // 7 no, com, serving
    xf(164, 0, 0, 1, `horizontal="center" vertical="center"`) + // 8 date (d-mmm)
    xf(0, 0, 0, 1, `horizontal="center" vertical="center" wrapText="1"`) + // 9 date range (text)
    xf(4, 0, 0, 1, `horizontal="right" vertical="top"`) + // 10 revenue  #,##0.00
    xf(0, 0, 0, 1, `horizontal="right" vertical="top"`) + // 11 "-"
    xf(0, 1, 0, 1, `horizontal="right" vertical="center"`) + // 12 total label
    xf(4, 1, 0, 1, `horizontal="right" vertical="center"`) + // 13 total value
    `</cellXfs></styleSheet>`;

  const xmlHead = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
  return createZip([
    { name: "[Content_Types].xml", data: `${xmlHead}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: "_rels/.rels", data: `${xmlHead}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", data: `${xmlHead}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Event Summary" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", data: `${xmlHead}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/styles.xml", data: styles },
    { name: "xl/worksheets/sheet1.xml", data: sheet },
  ]);
}
