import type { Block, LayoutDoc, Para } from "./layout";
import { fitLogo, joinAddress, STAMP_MAX } from "./layout";
import { createZip } from "./zip";

const esc = (t: string) =>
  t
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const PAGE_W = 11906;
const PAGE_H = 16838;
const MARGIN = 851;
const CONTENT = PAGE_W - MARGIN * 2; // 10204 twips
const BORDER = '<w:top w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/><w:left w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/><w:right w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/>';

type RunOpts = { bold?: boolean; size?: number; color?: string; underline?: boolean; hl?: string };
function run(text: string, o: RunOpts = {}): string {
  const rpr = `${o.bold ? "<w:b/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.size ? `<w:sz w:val="${o.size}"/><w:szCs w:val="${o.size}"/>` : ""}${o.underline ? '<w:u w:val="single"/>' : ""}${o.hl ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.hl}"/>` : ""}`;
  const parts = text.split("\n");
  return parts.map((p, i) => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}${i > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(p)}</w:t></w:r>`).join("");
}
function para(text: string, o: RunOpts & { align?: "left" | "center" | "right"; after?: number; before?: number; fill?: string } = {}): string {
  return `<w:p><w:pPr>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 0}"/>${o.align ? `<w:jc w:val="${o.align}"/>` : ""}</w:pPr>${text ? run(text, o) : ""}</w:p>`;
}
function cell(width: number, inner: string, o: { shade?: string; span?: number; borders?: boolean; borderXml?: string } = {}): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ""}${o.borderXml ? `<w:tcBorders>${o.borderXml}</w:tcBorders>` : o.borders === false ? '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' : ""}${o.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shade}"/>` : ""}<w:tcMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar></w:tcPr>${inner}</w:tc>`;
}
function table(grid: number[], rows: string, borders = true): string {
  return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT}" w:type="dxa"/><w:tblLayout w:type="fixed"/>${borders ? `<w:tblBorders>${BORDER}<w:insideH w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="9CA3AF"/></w:tblBorders>` : ""}</w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join("")}</w:tblGrid>${rows}</w:tbl>`;
}
const heading = (t: string) => para(t.toUpperCase(), { bold: true, size: 20, color: "1F2937", before: 200, after: 80 });

const PANEL_BORDER = '<w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="8" w:space="0" w:color="000000"/>';

function panelPara(p: Para): string {
  return para(p.text, { bold: p.b, underline: p.u, size: Math.round((p.size ?? 11) * 2), color: p.fg, hl: p.hl, fill: p.bg, align: p.c ? "center" : "left", after: 20 });
}

const NIL = '<w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>';
const RULE = (side: "top" | "bottom") => `<w:${side} w:val="single" w:sz="8" w:space="0" w:color="000000"/>`;
const SPACER = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="40" w:lineRule="exact"/></w:pPr></w:p>';

function blockXml(b: Block, d: LayoutDoc): string {
  if (b.t === "panel" && b.plain) {
    const total = b.widths.reduce((x, y) => x + y, 0);
    const grid = b.widths.map((w) => Math.round((w / total) * CONTENT));
    const body = `<w:tr>${b.cells.map((c, i) => cell(grid[i], c.length ? c.map(panelPara).join("") : para(""), { borderXml: NIL })).join("")}</w:tr>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join("")}</w:tblGrid>${body}</w:tbl>${SPACER}`;
  }
  if (b.t === "items") {
    const total = b.widths.reduce((x, y) => x + y, 0);
    const grid = b.widths.map((w) => Math.round((w / total) * CONTENT));
    const jc = (a: string) => (a === "c" ? "center" : a === "r" ? "right" : "left");
    const head = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${b.head.map((h, i) => cell(grid[i], para(h, { size: 20, align: jc(b.align[i]) }), { borderXml: `${RULE("top")}<w:left w:val="nil"/>${RULE("bottom")}<w:right w:val="nil"/>` })).join("")}</w:tr>`;
    const rows = b.rows
      .map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c, i) => cell(grid[i], c.map((p, k) => (i === 1 || k >= 0 ? para(p.text, { bold: p.b, underline: p.u, size: Math.round((p.size ?? 10) * 2), align: p.c ? "center" : jc(b.align[i]), after: k === c.length - 1 ? 120 : 0 }) : "")).join(""), { borderXml: NIL })).join("")}</w:tr>`)
      .join("");
    const rule = `<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="8" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join("")}</w:tblGrid>${head}${rows}</w:tbl>${rule}`;
  }
  if (b.t === "sigline") {
    const gap = 700;
    const w = Math.floor((CONTENT - gap) / 2);
    // the side without a picture keeps the same room, so both signature lines are at the same height
    const anyImg = b.boxes.find((bx) => bx.image)?.image;
    const blankTwips = anyImg ? fitLogo(anyImg, STAMP_MAX.w, STAMP_MAX.h).h * 20 + 20 : 1500;
    const side = (bx: (typeof b.boxes)[number]) => {
      const top = bx.image ? stampDrawing(d) : `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="${blankTwips}" w:lineRule="exact"/></w:pPr></w:p>`;
      const label = `<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="8" w:space="4" w:color="000000"/></w:pBdr><w:keepNext/><w:spacing w:before="0" w:after="40"/></w:pPr>${run(bx.label, { bold: true, size: 20 })}</w:p>`;
      return top + label + bx.lines.map((l) => para(l, { size: 18, after: 40 })).join("");
    };
    const [l, r] = [b.boxes[0], b.boxes[1]];
    return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="0"/></w:pPr></w:p><w:tbl><w:tblPr><w:tblW w:w="${CONTENT}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${w}"/><w:gridCol w:w="${gap}"/><w:gridCol w:w="${w}"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(w, side(l), { borderXml: NIL })}${cell(gap, para(""), { borderXml: NIL })}${cell(w, side(r), { borderXml: NIL })}</w:tr></w:tbl>`;
  }
  if (b.t === "panel") {
    const total = b.widths.reduce((x, y) => x + y, 0);
    const grid = b.widths.map((w) => Math.round((w / total) * CONTENT));
    const head = b.heads ? `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${b.heads.map((h, i) => cell(grid[i], para(h.text, { bold: true, size: 24, align: "center" }), { shade: h.bg })).join("")}</w:tr>` : "";
    const body = `<w:tr>${b.cells.map((c, i) => cell(grid[i], c.length ? c.map(panelPara).join("") : para(""))).join("")}</w:tr>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${CONTENT}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${PANEL_BORDER}<w:insideH w:val="single" w:sz="8" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="8" w:space="0" w:color="000000"/></w:tblBorders></w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join("")}</w:tblGrid>${head}${body}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`;
  }
  if (b.t === "kv") {
    // two columns of "label | value" pairs; long values (customer, venue, address) take a whole row
    const lw = 1700;
    const vw = (CONTENT - lw * 2) / 2;
    const grid = [lw, vw, lw, vw];
    const rows: string[] = [];
    const lab = (t: string, w: number) => cell(w, para(t, { bold: true, size: 18 }), { shade: "F3F4F6" });
    const isWide = (k: string) => k === "Customer" || k === "Venue" || k.startsWith("Delivery Address");
    let pending: [string, string] | null = null;
    const flush = () => {
      if (!pending) return;
      rows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${lab(pending[0], lw)}${cell(vw, para(pending[1], { size: 18 }))}${cell(lw, para(""), { shade: "F3F4F6" })}${cell(vw, para(""))}</w:tr>`);
      pending = null;
    };
    for (const r of b.rows) {
      if (isWide(r[0])) {
        flush();
        rows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${lab(r[0], lw)}${cell(CONTENT - lw, para(r[1], { size: 18 }), { span: 3 })}</w:tr>`);
      } else if (!pending) {
        pending = r;
      } else {
        rows.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${lab(pending[0], lw)}${cell(vw, para(pending[1], { size: 18 }))}${lab(r[0], lw)}${cell(vw, para(r[1], { size: 18 }))}</w:tr>`);
        pending = null;
      }
    }
    flush();
    return (b.title ? heading(b.title) : "") + table(grid, rows.join(""));
  }
  if (b.t === "table") {
    const total = b.widths.reduce((x, y) => x + y, 0);
    const grid = b.widths.map((w) => Math.round((w / total) * CONTENT));
    const jc = (a: string) => (a === "c" ? "center" : a === "r" ? "right" : "left");
    const head = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${b.head.map((h, i) => cell(grid[i], para(h, { bold: true, size: 18, align: "center" }), { shade: "E5E7EB" })).join("")}</w:tr>`;
    const body = b.rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((c, i) => cell(grid[i], para(c, { size: 18, align: jc(b.align[i]) }))).join("")}</w:tr>`).join("");
    return (b.title ? heading(b.title) : "") + table(grid, head + body);
  }
  if (b.t === "text") {
    return heading(b.title) + table([CONTENT], `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cell(CONTENT, para(b.body, { size: 18 }))}</w:tr>`);
  }
  // signature boxes
  const n = b.boxes.length;
  const w = Math.floor(CONTENT / n);
  const grid = Array.from({ length: n }, () => w);
  const cells = b.boxes
    .map((bx) => cell(w, para(bx.label, { bold: true, size: 18, after: 60 }) + (bx.image ? stampDrawing(d) : "") + bx.lines.map((l, i) => para(l, { size: 18, before: bx.image && i === 1 ? 20 : 280 })).join("")))
    .join("");
  return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="0"/></w:pPr></w:p>` + table(grid, `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="2100" w:hRule="atLeast"/></w:trPr>${cells}</w:tr>`);
}

function drawingXml(img: { width: number; height: number }, rid: string, id: number, name: string, maxW: number, maxH: number, align: "left" | "center"): string {
  const f = fitLogo({ bytes: new Uint8Array(), mime: "image/png", width: img.width, height: img.height }, maxW, maxH);
  const cx = f.w * 12700;
  const cy = f.h * 12700;
  return `<w:p><w:pPr><w:spacing w:after="0"/><w:jc w:val="${align}"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${name}" descr="${name}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

function logoDrawing(d: LayoutDoc, maxW: number, maxH: number, align: "left" | "center"): string {
  return d.brand.logo ? drawingXml(d.brand.logo, "rIdLogo", 1, "Company logo", maxW, maxH, align) : "";
}

/** The picture (stamp + signature) shown in a sign-off box: it lives in the document body, so it has its own relationship. */
function stampDrawing(d: LayoutDoc): string {
  const img = d.blocks.flatMap((b) => (b.t === "sign" || b.t === "sigline" ? b.boxes : [])).find((bx) => bx.image)?.image;
  return img ? drawingXml(img, "rIdStamp", 2, "Company stamp", STAMP_MAX.w, STAMP_MAX.h, "center") : "";
}

/** Event Order look: logo in the middle, then the company line, then the document reference line. */
function centeredHeaderXml(d: LayoutDoc): string {
  const b = d.brand;
  const line = [b.registrationNo ? `${b.name} (${b.registrationNo})` : b.name, b.addressLines.length ? joinAddress(b.addressLines) : "[Company address not set]"].join(", ");
  const logo = b.logo ? logoDrawing(d, 100, 80, "center") : para(b.name, { bold: true, size: 28, align: "center" });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">${logo}${para(line, { size: 16, align: "center", color: b.addressLines.length ? "374151" : "B91C1C" })}${b.contactLine ? para(b.contactLine, { size: 16, align: "center", color: "374151" }) : ""}${d.refLine ? para(d.refLine, { size: 16, bold: true, align: "center", before: 40 }) : ""}</w:hdr>`;
}

/** Delivery Order look (AutoCount style): logo on the left, company name and details in the middle. */
function doHeaderXml(d: LayoutDoc): string {
  const b = d.brand;
  const side = 2400;
  const mid = CONTENT - side * 2;
  const logo = b.logo ? logoDrawing(d, 110, 72, "left") : "";
  const text =
    para(b.name.toUpperCase(), { bold: true, size: 28, align: "center", after: 20 }) +
    (b.registrationNo ? para(b.registrationNo, { size: 14, align: "center" }) : "") +
    (b.addressLines.length ? para(joinAddress(b.addressLines), { size: 16, align: "center" }) : para("[Company address not set]", { size: 16, align: "center", color: "B91C1C" })) +
    (b.contactLine ? para(b.contactLine, { size: 16, align: "center" }) : "");
  const row = `<w:tr>${cell(side, logo || para(""), { borders: false })}${cell(mid, text, { borders: false })}${cell(side, para(""), { borders: false })}</w:tr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">${table([side, mid, side], row, false)}${para("")}</w:hdr>`;
}

function headerXml(d: LayoutDoc): string {
  if (d.letterhead === "do") return doHeaderXml(d);
  if (d.centered) return centeredHeaderXml(d);
  const b = d.brand;
  const lw = 3000;
  let logo = "";
  if (b.logo) {
    logo = logoDrawing(d, 150, 56, "left");
  } else {
    logo = para(b.name, { bold: true, size: 22, color: "111827" });
  }
  const right =
    para(b.name, { bold: true, size: 24, align: "right" }) +
    (b.registrationNo ? para(`Company No: ${b.registrationNo}`, { size: 16, align: "right", color: "4B5563" }) : "") +
    (b.addressLines.length ? para(b.addressLines.join("\n"), { size: 16, align: "right", color: "4B5563" }) : para("[Company address not set]", { size: 16, align: "right", color: "B91C1C" })) +
    (b.contactLine ? para(b.contactLine, { size: 16, align: "right", color: "4B5563" }) : "") +
    (b.headerNote ? para(b.headerNote, { size: 16, align: "right", color: "4B5563" }) : "");
  const row = `<w:tr>${cell(lw, logo, { borders: false })}${cell(CONTENT - lw, right, { borders: false })}</w:tr>`;
  const rule = `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="1" w:color="374151"/></w:pBdr><w:spacing w:after="0"/></w:pPr></w:p>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">${table([lw, CONTENT - lw], row, false)}${rule}</w:hdr>`;
}

function footerXml(d: LayoutDoc): string {
  const field = (instr: string) => `<w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>`;
  const left = d.footer ? `${d.footer}\n` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="9CA3AF"/></w:pBdr><w:spacing w:after="0"/><w:jc w:val="center"/></w:pPr>${left ? run(left, { size: 16, color: "4B5563" }) : ""}${run(`${d.number}  |  ${d.title}  |  Version ${d.version}  |  Page `, { size: 16, color: "4B5563" })}${field("PAGE")}${run(" of ", { size: 16, color: "4B5563" })}${field("NUMPAGES")}</w:p></w:ftr>`;
}

/** A real Word file (.docx): editable text and tables, the logo in the header, page numbers in the footer, A4. */
export function buildDocx(d: LayoutDoc): Uint8Array {
  const metaRows: string[] = [];
  for (let i = 0; i < d.meta.length; i += 2) {
    const a = d.meta[i];
    const c = d.meta[i + 1];
    const lw = 1900;
    const vw = (CONTENT - lw * 2) / 2;
    metaRows.push(`<w:tr>${cell(lw, para(a[0], { bold: true, size: 18 }), { shade: "F3F4F6" })}${cell(vw, para(a[1], { size: 18 }))}${c ? cell(lw, para(c[0], { bold: true, size: 18 }), { shade: "F3F4F6" }) + cell(vw, para(c[1], { size: 18 })) : cell(lw, para("")) + cell(vw, para(""))}</w:tr>`);
  }
  const lw = 1900;
  const body =
    (d.titleBox
      ? `<w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="12" w:space="3" w:color="000000"/><w:left w:val="single" w:sz="12" w:space="6" w:color="000000"/><w:bottom w:val="single" w:sz="12" w:space="3" w:color="000000"/><w:right w:val="single" w:sz="12" w:space="6" w:color="000000"/></w:pBdr><w:spacing w:before="60" w:after="200"/><w:ind w:left="${CONTENT - 3600}" w:right="0"/><w:jc w:val="center"/></w:pPr>${run(d.title, { bold: true, size: 40 })}</w:p>`
      : para(d.title, { bold: true, size: d.centered ? 36 : 32, align: "center", before: 60, after: 120, color: "111827" })) +
    (metaRows.length ? table([lw, (CONTENT - lw * 2) / 2, lw, (CONTENT - lw * 2) / 2], metaRows.join("")) : "") +
    d.blocks.map((b) => blockXml(b, d)).join("") +
    para("");
  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rIdHdr"/><w:footerReference w:type="default" r:id="rIdFtr"/><w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/><w:pgMar w:top="${d.centered ? 2900 : d.letterhead === "do" ? 2500 : 2300}" w:right="${MARGIN}" w:bottom="1134" w:left="${MARGIN}" w:header="454" w:footer="454" w:gutter="0"/></w:sectPr>`;
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}${sect}</w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-MY"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const ext = d.brand.logo ? (d.brand.logo.mime === "image/png" ? "png" : "jpeg") : null;
  const stampImg = d.blocks.flatMap((b) => (b.t === "sign" || b.t === "sigline" ? b.boxes : [])).find((bx) => bx.image)?.image ?? null;
  const stampExt = stampImg ? (stampImg.mime === "image/png" ? "png" : "jpeg") : null;
  const exts = [...new Set([ext, stampExt].filter(Boolean))] as string[];
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdSty" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${stampImg ? `<Relationship Id="rIdStamp" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/stamp.${stampExt}"/>` : ""}</Relationships>`;
  const hdrRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${ext ? `<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.${ext}"/>` : ""}</Relationships>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(`${d.title} ${d.number}`)}</dc:title><dc:creator>${esc(d.brand.name)}</dc:creator></cp:coreProperties>`;
  return createZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rels },
    { name: "word/document.xml", data: document },
    { name: "word/styles.xml", data: styles },
    { name: "word/_rels/document.xml.rels", data: docRels },
    { name: "word/header1.xml", data: headerXml(d) },
    { name: "word/_rels/header1.xml.rels", data: hdrRels },
    { name: "word/footer1.xml", data: footerXml(d) },
    { name: "docProps/core.xml", data: core },
    ...(ext && d.brand.logo ? [{ name: `word/media/logo.${ext}`, data: d.brand.logo.bytes }] : []),
    ...(stampExt && stampImg ? [{ name: `word/media/stamp.${stampExt}`, data: stampImg.bytes }] : []),
  ]);
}
