import { jsPDF } from "jspdf";
import autoTableImport from "jspdf-autotable";
import type { LayoutDoc } from "./layout";
import { fitLogo } from "./layout";

// the package is CommonJS: depending on how it is bundled the function is the import itself or its "default"
const autoTable: typeof autoTableImport = (autoTableImport as unknown as { default?: typeof autoTableImport }).default ?? autoTableImport;

/** jsPDF's standard fonts only draw Latin-1: other characters are swapped for something close instead of printing garbage. */
const plain = (s: string) =>
  s
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x09\x0A\x20-\x7E -ÿ]/g, "?");

const MARGIN = 36;
const GREY: [number, number, number] = [156, 163, 175];

/** A4 PDF drawn from the same layout as the screen and the Word file. */
export function buildPdf(d: LayoutDoc): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const innerW = pageW - MARGIN * 2;
  const b = d.brand;
  const TOP = 112;

  const drawHeader = () => {
    let x = MARGIN;
    if (b.logo) {
      const f = fitLogo(b.logo, 150, 56);
      doc.addImage(b.logo.bytes, b.logo.mime === "image/png" ? "PNG" : "JPEG", MARGIN, 28, f.w, f.h);
      x = MARGIN + f.w + 12;
    } else {
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(17, 24, 39);
      doc.text(plain(b.name), MARGIN, 44, { maxWidth: 170 });
    }
    void x;
    const right = pageW - MARGIN;
    let y = 36;
    doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(17, 24, 39);
    doc.text(plain(b.name), right, y, { align: "right" });
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(75, 85, 99);
    const lines: string[] = [];
    if (b.registrationNo) lines.push(`Company No: ${b.registrationNo}`);
    if (b.addressLines.length) lines.push(...b.addressLines);
    if (b.contactLine) lines.push(b.contactLine);
    if (b.headerNote) lines.push(b.headerNote);
    for (const l of lines.slice(0, 5)) {
      y += 10.5;
      doc.text(plain(l), right, y, { align: "right" });
    }
    if (!b.addressLines.length) {
      y += 10.5;
      doc.setTextColor(185, 28, 28);
      doc.text("[Company address not set]", right, y, { align: "right" });
    }
    doc.setDrawColor(55, 65, 81).setLineWidth(1).line(MARGIN, 96, pageW - MARGIN, 96);
  };

  const drawFooter = (page: number) => {
    doc.setDrawColor(...GREY).setLineWidth(0.5).line(MARGIN, pageH - 38, pageW - MARGIN, pageH - 38);
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(75, 85, 99);
    if (d.footer) doc.text(plain(d.footer), pageW / 2, pageH - 28, { align: "center", maxWidth: innerW });
    doc.text(plain(`${d.number}  |  ${d.title}  |  Version ${d.version}  |  Page ${page} of {total}`), pageW / 2, pageH - 17, { align: "center" });
  };

  const common = {
    margin: { left: MARGIN, right: MARGIN, top: TOP, bottom: 50 },
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 4, lineColor: GREY, lineWidth: 0.5, textColor: [17, 24, 39] as [number, number, number], overflow: "linebreak" as const, valign: "top" as const },
    headStyles: { fillColor: [229, 231, 235] as [number, number, number], textColor: [17, 24, 39] as [number, number, number], fontStyle: "bold" as const, halign: "center" as const },
    theme: "grid" as const,
  };
  type Last = { lastAutoTable?: { finalY: number } };
  const lastY = () => ((doc as unknown as Last).lastAutoTable?.finalY ?? TOP) as number;
  const sectionTitle = (t: string, y: number) => {
    if (y > pageH - 110) {
      doc.addPage();
      y = TOP;
    }
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(31, 41, 55);
    doc.text(plain(t.toUpperCase()), MARGIN, y + 10);
    return y + 14;
  };

  drawHeader();
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(17, 24, 39);
  doc.text(plain(d.title), pageW / 2, TOP + 8, { align: "center" });
  const metaBody: string[][] = [];
  for (let i = 0; i < d.meta.length; i += 2) metaBody.push([d.meta[i][0], plain(d.meta[i][1]), d.meta[i + 1]?.[0] ?? "", plain(d.meta[i + 1]?.[1] ?? "")]);
  autoTable(doc, {
    ...common,
    startY: TOP + 20,
    body: metaBody,
    columnStyles: { 0: { cellWidth: 100, fontStyle: "bold", fillColor: [243, 244, 246] }, 1: { cellWidth: innerW / 2 - 100 }, 2: { cellWidth: 100, fontStyle: "bold", fillColor: [243, 244, 246] }, 3: { cellWidth: innerW / 2 - 100 } },
  });

  for (const blk of d.blocks) {
    let y = lastY() + 8;
    if (blk.t === "kv") {
      y = sectionTitle(blk.title ?? "", y);
      const wide = (k: string) => k === "Customer" || k === "Venue" || k.startsWith("Delivery Address");
      const body: unknown[][] = [];
      let pend: [string, string] | null = null;
      const label = (t: string) => ({ content: t, styles: { fontStyle: "bold" as const, fillColor: [243, 244, 246] as [number, number, number] } });
      for (const r of blk.rows) {
        if (wide(r[0])) {
          if (pend) body.push([label(pend[0]), plain(pend[1]), label(""), ""]);
          pend = null;
          body.push([label(r[0]), { content: plain(r[1]), colSpan: 3 }]);
        } else if (!pend) pend = r;
        else {
          body.push([label(pend[0]), plain(pend[1]), label(r[0]), plain(r[1])]);
          pend = null;
        }
      }
      if (pend) body.push([label((pend as [string, string])[0]), plain((pend as [string, string])[1]), label(""), ""]);
      autoTable(doc, { ...common, startY: y, body: body as never, columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: innerW / 2 - 100 }, 2: { cellWidth: 100 }, 3: { cellWidth: innerW / 2 - 100 } } });
    } else if (blk.t === "table") {
      y = sectionTitle(blk.title ?? "", y);
      const total = blk.widths.reduce((a, c) => a + c, 0);
      const cs: Record<number, { cellWidth: number; halign: "left" | "center" | "right" }> = {};
      blk.widths.forEach((w, i) => (cs[i] = { cellWidth: (w / total) * innerW, halign: blk.align[i] === "c" ? "center" : blk.align[i] === "r" ? "right" : "left" }));
      autoTable(doc, { ...common, startY: y, head: [blk.head], body: blk.rows.map((r) => r.map(plain)), columnStyles: cs, rowPageBreak: "avoid" });
    } else if (blk.t === "text") {
      y = sectionTitle(blk.title, y);
      autoTable(doc, { ...common, startY: y, body: [[plain(blk.body)]], rowPageBreak: "avoid" });
    } else {
      // signature boxes: kept together on one page
      if (y > pageH - 190) {
        doc.addPage();
        y = TOP;
      }
      const n = blk.boxes.length;
      const w = innerW / n;
      blk.boxes.forEach((bx, i) => {
        const x = MARGIN + i * w;
        doc.setDrawColor(...GREY).setLineWidth(0.5).rect(x, y + 6, w, 120);
        doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(17, 24, 39);
        doc.text(plain(bx.label), x + 6, y + 20);
        doc.setFont("helvetica", "normal").setFontSize(8.5);
        bx.lines.forEach((l, k) => doc.text(plain(l), x + 6, y + 52 + k * 30, { maxWidth: w - 12 }));
      });
      (doc as unknown as Last).lastAutoTable = { finalY: y + 126 };
    }
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (p > 1) drawHeader();
    drawFooter(p);
  }
  doc.putTotalPages("{total}");
  return new Uint8Array(doc.output("arraybuffer"));
}
