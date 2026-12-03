import { jsPDF } from "jspdf";
import autoTableImport from "jspdf-autotable";
import type { LayoutDoc, Para } from "./layout";
import { fitLogo, joinAddress, STAMP_MAX } from "./layout";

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
  const TOP = d.centered ? 144 : d.letterhead === "do" ? 112 : 112;

  const hex = (h: string): [number, number, number] => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];

  const drawCenteredHeader = () => {
    let y = 24;
    if (b.logo) {
      const f = fitLogo(b.logo, 100, 72);
      doc.addImage(b.logo.bytes, b.logo.mime === "image/png" ? "PNG" : "JPEG", pageW / 2 - f.w / 2, y, f.w, f.h);
      y += f.h + 10;
    } else {
      doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(17, 24, 39);
      doc.text(plain(b.name), pageW / 2, y + 14, { align: "center" });
      y += 24;
    }
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(55, 65, 81);
    const line = [b.registrationNo ? `${b.name} (${b.registrationNo})` : b.name, b.addressLines.length ? joinAddress(b.addressLines) : "[Company address not set]"].join(", ");
    const wrapped = doc.splitTextToSize(plain(line), innerW) as string[];
    for (const l of wrapped.slice(0, 2)) {
      y += 9.5;
      doc.text(l, pageW / 2, y, { align: "center" });
    }
    if (b.contactLine) {
      y += 9.5;
      doc.text(plain(b.contactLine), pageW / 2, y, { align: "center" });
    }
    if (d.refLine) {
      y += 12;
      doc.setFont("helvetica", "bold").setTextColor(17, 24, 39);
      doc.text(plain(d.refLine), pageW / 2, y, { align: "center", maxWidth: innerW });
    }
  };

  /** Delivery Order look (AutoCount style): logo on the left, company name and details in the middle. */
  const drawDoHeader = () => {
    if (b.logo) {
      const f = fitLogo(b.logo, 110, 72);
      doc.addImage(b.logo.bytes, b.logo.mime === "image/png" ? "PNG" : "JPEG", MARGIN, 22, f.w, f.h);
    }
    const cx = pageW / 2;
    let y = 36;
    doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(0, 0, 0);
    doc.text(plain(b.name.toUpperCase()), cx, y, { align: "center" });
    doc.setFont("helvetica", "normal").setTextColor(0, 0, 0);
    if (b.registrationNo) {
      y += 11;
      doc.setFontSize(7);
      doc.text(plain(b.registrationNo), cx, y, { align: "center" });
    }
    doc.setFontSize(8);
    const addr = b.addressLines.length ? joinAddress(b.addressLines) : "[Company address not set]";
    if (!b.addressLines.length) doc.setTextColor(185, 28, 28);
    for (const l of (doc.splitTextToSize(plain(addr), innerW - 240) as string[]).slice(0, 3)) {
      y += 10;
      doc.text(l, cx, y, { align: "center" });
    }
    doc.setTextColor(0, 0, 0);
    if (b.contactLine) {
      y += 10;
      doc.text(plain(b.contactLine), cx, y, { align: "center" });
    }
  };

  const drawHeader = () => {
    if (d.letterhead === "do") return drawDoHeader();
    if (d.centered) return drawCenteredHeader();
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
  const lastY = () => ((doc as unknown as Last).lastAutoTable?.finalY ?? TOP + 14) as number;
  const sectionTitle = (t: string, y: number) => {
    if (y > pageH - 110) {
      doc.addPage();
      y = TOP;
    }
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(31, 41, 55);
    doc.text(plain(t.toUpperCase()), MARGIN, y + 10);
    return y + 14;
  };

  // a panel: a bordered box of two (or more) columns whose lines have their own look (bold, underline, colours). Drawn by hand; a long one continues on the next page.
  const drawPanel = (blk: Extract<LayoutDoc["blocks"][number], { t: "panel" }>, startY: number): number => {
    const total = blk.widths.reduce((a, c) => a + c, 0);
    const colW = blk.widths.map((w) => (w / total) * innerW);
    const PAD = 5;
    type Ln = { text: string; p: Para; h: number; first: boolean; last: boolean };
    const lay: Ln[][] = blk.cells.map((paras, ci) => {
      const out: Ln[] = [];
      for (const p of paras) {
        const size = p.size ?? 11;
        doc.setFont("helvetica", p.b ? "bold" : "normal").setFontSize(size);
        const wrapped = p.text ? (doc.splitTextToSize(plain(p.text), colW[ci] - PAD * 2) as string[]) : [""];
        wrapped.forEach((text, k) => out.push({ text, p, h: size * 1.28 + (k === wrapped.length - 1 ? 1.5 : 0), first: k === 0, last: k === wrapped.length - 1 }));
      }
      return out;
    });
    let y = startY;
    const idx = lay.map(() => 0);
    let firstSegment = true;
    const headH = blk.heads ? 22 : 0;
    for (;;) {
      if (y > pageH - 90) {
        doc.addPage();
        y = TOP;
      }
      const bottom = pageH - 50;
      let top = y;
      if (blk.heads) {
        let x = MARGIN;
        blk.heads.forEach((h, ci) => {
          if (h.bg) doc.setFillColor(...hex(h.bg)).rect(x, top, colW[ci], headH, "F");
          doc.setDrawColor(0, 0, 0).setLineWidth(0.9).rect(x, top, colW[ci], headH);
          doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(0, 0, 0);
          doc.text(plain(h.text), x + colW[ci] / 2, top + 15, { align: "center" });
          x += colW[ci];
        });
        top += headH;
      }
      // how many lines of each column fit in what is left of this page
      const take = lay.map((col, ci) => {
        let h = PAD * 2;
        let n = 0;
        while (idx[ci] + n < col.length && h + col[idx[ci] + n].h <= bottom - top) {
          h += col[idx[ci] + n].h;
          n++;
        }
        return { n, h };
      });
      if (take.every((tk) => tk.n === 0) && lay.some((col, ci) => idx[ci] < col.length)) {
        // nothing fits here: start a fresh page (guard: a brand-new page always takes at least one line)
        if (y > TOP + 1) {
          doc.addPage();
          y = TOP;
          continue;
        }
        take.forEach((tk, ci) => (tk.n = idx[ci] < lay[ci].length ? 1 : 0));
      }
      const rowH = Math.max(...take.map((tk) => tk.h), PAD * 2 + 8);
      let x = MARGIN;
      lay.forEach((col, ci) => {
        let cy = top + PAD;
        for (let k = 0; k < take[ci].n; k++) {
          const ln = col[idx[ci] + k];
          const size = ln.p.size ?? 11;
          if (ln.p.bg) doc.setFillColor(...hex(ln.p.bg)).rect(x, cy - 1, colW[ci], ln.h + 0.5, "F");
          doc.setFont("helvetica", ln.p.b ? "bold" : "normal").setFontSize(size);
          const fg = ln.p.fg ? hex(ln.p.fg) : ([0, 0, 0] as [number, number, number]);
          doc.setTextColor(...fg);
          const tw = doc.getTextWidth(ln.text);
          const tx = ln.p.c ? x + colW[ci] / 2 - tw / 2 : x + PAD;
          if (ln.p.hl && ln.text) doc.setFillColor(...hex(ln.p.hl)).rect(tx - 1, cy - 1, tw + 2, ln.h, "F");
          doc.text(ln.text, tx, cy + size * 0.95);
          if (ln.p.u && ln.text) doc.setDrawColor(...fg).setLineWidth(0.6).line(tx, cy + size * 1.05, tx + tw, cy + size * 1.05);
          cy += ln.h;
        }
        idx[ci] += take[ci].n;
        if (!blk.plain) doc.setDrawColor(0, 0, 0).setLineWidth(0.9).rect(x, top, colW[ci], rowH);
        x += colW[ci];
      });
      y = top + rowH;
      firstSegment = false;
      if (lay.every((col, ci) => idx[ci] >= col.length)) break;
      doc.addPage();
      y = TOP;
    }
    void firstSegment;
    return y;
  };

  drawHeader();
  if (d.titleBox) {
    const bw = 180;
    doc.setDrawColor(0, 0, 0).setLineWidth(1.5).rect(pageW - MARGIN - bw, TOP, bw, 30);
    doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(0, 0, 0);
    doc.text(plain(d.title), pageW - MARGIN - bw / 2, TOP + 22, { align: "center" });
  } else {
    doc.setFont("helvetica", "bold").setFontSize(d.centered ? 18 : 16).setTextColor(17, 24, 39);
    doc.text(plain(d.title), pageW / 2, TOP + 8, { align: "center" });
  }
  const metaBody: string[][] = [];
  for (let i = 0; i < d.meta.length; i += 2) metaBody.push([d.meta[i][0], plain(d.meta[i][1]), d.meta[i + 1]?.[0] ?? "", plain(d.meta[i + 1]?.[1] ?? "")]);
  if (metaBody.length) autoTable(doc, {
    ...common,
    startY: TOP + 20,
    body: metaBody,
    columnStyles: { 0: { cellWidth: 100, fontStyle: "bold", fillColor: [243, 244, 246] }, 1: { cellWidth: innerW / 2 - 100 }, 2: { cellWidth: 100, fontStyle: "bold", fillColor: [243, 244, 246] }, 3: { cellWidth: innerW / 2 - 100 } },
  });

  let panelEnd = TOP + 20;
  if (d.titleBox) (doc as unknown as Last).lastAutoTable = { finalY: TOP + 38 };
  for (const blk of d.blocks) {
    let y = lastY() + 8;
    if (blk.t === "panel") {
      panelEnd = drawPanel(blk, y - 6);
      (doc as unknown as Last).lastAutoTable = { finalY: panelEnd };
    } else if (blk.t === "kv") {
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
    } else if (blk.t === "items") {
      const total = blk.widths.reduce((a, c) => a + c, 0);
      const colW = blk.widths.map((w) => (w / total) * innerW);
      const colX = colW.map((_, i) => MARGIN + colW.slice(0, i).reduce((a, c) => a + c, 0));
      const PAD = 4;
      const drawHead = (yy: number) => {
        doc.setDrawColor(0, 0, 0).setLineWidth(0.8).line(MARGIN, yy, pageW - MARGIN, yy);
        doc.line(MARGIN, yy + 20, pageW - MARGIN, yy + 20);
        doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(0, 0, 0);
        blk.head.forEach((h, i) => {
          const x = blk.align[i] === "c" ? colX[i] + colW[i] / 2 : colX[i] + PAD;
          doc.text(plain(h), x, yy + 14, { align: blk.align[i] === "c" ? "center" : "left" });
        });
        return yy + 20 + 8;
      };
      y = drawHead(y);
      const lineH = (size: number) => size * 1.3;
      blk.rows.forEach((row) => {
        const cellLines = row.map((paras, ci) => {
          const out: { text: string; p: Para; h: number }[] = [];
          for (const p of paras) {
            const size = p.size ?? 10;
            doc.setFont("helvetica", p.b ? "bold" : "normal").setFontSize(size);
            const wrapped = p.text ? (doc.splitTextToSize(plain(p.text), colW[ci] - PAD * 2) as string[]) : [""];
            wrapped.forEach((text) => out.push({ text, p, h: lineH(size) }));
          }
          return out;
        });
        // the line index to start from in each column (a very long item continues on the next page)
        const idx = cellLines.map(() => 0);
        for (;;) {
          const room = pageH - 60 - y;
          const take = cellLines.map((col, ci) => {
            let h = 0;
            let n = 0;
            while (idx[ci] + n < col.length && h + col[idx[ci] + n].h <= room) {
              h += col[idx[ci] + n].h;
              n++;
            }
            return { n, h };
          });
          if (take.every((tk) => tk.n === 0) && cellLines.some((col, ci) => idx[ci] < col.length)) {
            doc.addPage();
            y = drawHead(TOP);
            continue;
          }
          cellLines.forEach((col, ci) => {
            let cy = y;
            for (let k = 0; k < take[ci].n; k++) {
              const ln = col[idx[ci] + k];
              doc.setFont("helvetica", ln.p.b ? "bold" : "normal").setFontSize(ln.p.size ?? 10).setTextColor(0, 0, 0);
              const tw = doc.getTextWidth(ln.text);
              const centered = ln.p.c || blk.align[ci] === "c";
              const tx = centered ? colX[ci] + colW[ci] / 2 - tw / 2 : colX[ci] + PAD;
              doc.text(ln.text, tx, cy + (ln.p.size ?? 10) * 0.95);
              if (ln.p.u && ln.text) doc.setDrawColor(0, 0, 0).setLineWidth(0.5).line(tx, cy + (ln.p.size ?? 10) * 1.08, tx + tw, cy + (ln.p.size ?? 10) * 1.08);
              cy += ln.h;
            }
            idx[ci] += take[ci].n;
          });
          y += Math.max(...take.map((tk) => tk.h), 0) + 6;
          if (cellLines.every((col, ci) => idx[ci] >= col.length)) break;
          doc.addPage();
          y = drawHead(TOP);
        }
      });
      doc.setDrawColor(0, 0, 0).setLineWidth(0.8).line(MARGIN, y + 2, pageW - MARGIN, y + 2);
      (doc as unknown as Last).lastAutoTable = { finalY: y + 4 };
    } else if (blk.t === "sigline") {
      const imgH = blk.boxes.some((bx) => bx.image) ? STAMP_MAX.h : 60;
      if (y + imgH + 70 > pageH - 50) {
        doc.addPage();
        y = TOP;
      }
      const gap = 36;
      const w = (innerW - gap) / 2;
      const lineY = y + 14 + imgH;
      blk.boxes.slice(0, 2).forEach((bx, i) => {
        const x = MARGIN + i * (w + gap);
        if (bx.image) {
          const f = fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h);
          doc.addImage(bx.image.bytes, bx.image.mime === "image/png" ? "PNG" : "JPEG", x + (w - f.w) / 2, lineY - f.h - 2, f.w, f.h);
        }
        doc.setDrawColor(0, 0, 0).setLineWidth(0.8).line(x, lineY, x + w, lineY);
        doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(0, 0, 0);
        doc.text(plain(bx.label), x + 4, lineY + 13);
        doc.setFont("helvetica", "normal").setFontSize(9);
        bx.lines.forEach((l, k) => doc.text(plain(l), x + 4, lineY + 26 + k * 12, { maxWidth: w - 8 }));
      });
      (doc as unknown as Last).lastAutoTable = { finalY: lineY + 30 + Math.max(...blk.boxes.map((bx) => bx.lines.length)) * 12 };
    } else if (blk.t === "text") {
      y = sectionTitle(blk.title, y);
      autoTable(doc, { ...common, startY: y, body: [[plain(blk.body)]], rowPageBreak: "avoid" });
    } else {
      // signature boxes: kept together on one page
      if (y > pageH - 240) {
        doc.addPage();
        y = TOP;
      }
      const n = blk.boxes.length;
      const w = innerW / n;
      const boxH = blk.boxes.some((bx) => bx.image) ? 176 : 120;
      blk.boxes.forEach((bx, i) => {
        const x = MARGIN + i * w;
        doc.setDrawColor(...GREY).setLineWidth(0.5).rect(x, y + 6, w, boxH);
        doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(17, 24, 39);
        doc.text(plain(bx.label), x + 6, y + 20);
        doc.setFont("helvetica", "normal").setFontSize(8.5);
        if (bx.image) {
          const f = fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h);
          doc.addImage(bx.image.bytes, bx.image.mime === "image/png" ? "PNG" : "JPEG", x + (w - f.w) / 2, y + 24, f.w, f.h);
        }
        bx.lines.forEach((l, k) => doc.text(plain(l), x + 6, bx.image ? y + 138 + k * 12 : y + 52 + k * 30, { maxWidth: w - 12 }));
      });
      (doc as unknown as Last).lastAutoTable = { finalY: y + boxH + 6 };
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
