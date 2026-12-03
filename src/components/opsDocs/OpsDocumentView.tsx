import type { CSSProperties } from "react";
import type { Block, LayoutDoc, Para } from "@/lib/opsDocs/layout";
import { fitLogo, joinAddress, STAMP_MAX } from "@/lib/opsDocs/layout";

/** The document as it looks on paper (A4), drawn from the same layout as the PDF and the Word file. Used for the preview and the print page. */
export function OpsDocumentView({ doc, forPrint = false }: { doc: LayoutDoc; forPrint?: boolean }) {
  const b = doc.brand;
  const logo = b.logo ? fitLogo(b.logo, 150, 56) : null;
  const logoSrc = b.logo ? `data:${b.logo.mime};base64,${Buffer.from(b.logo.bytes).toString("base64")}` : null;
  const cell = "border border-gray-400 px-2 py-1 align-top text-[11px] leading-snug";
  const label = `${cell} bg-gray-100 font-bold`;

  const paraStyle = (p: Para): CSSProperties => ({
    fontWeight: p.b ? 700 : 400,
    textDecoration: p.u ? "underline" : undefined,
    textAlign: p.c ? "center" : "left",
    fontSize: `${p.size ?? 11}pt`,
    color: p.fg ? `#${p.fg}` : "#000",
    background: p.bg ? `#${p.bg}` : undefined,
    minHeight: p.text ? undefined : "0.9em",
  });

  const renderBlock = (blk: Block, i: number) => {
    if (blk.t === "items") {
      const total = blk.widths.reduce((a, c) => a + c, 0);
      const rule = "1.5px solid #000";
      const al = (a: string) => (a === "c" ? "center" : a === "r" ? "right" : "left");
      return (
        <table key={i} className="mt-2 w-full table-fixed border-collapse" style={{ borderBottom: rule }}>
          <colgroup>{blk.widths.map((w, k) => <col key={k} style={{ width: `${(w / total) * 100}%` }} />)}</colgroup>
          <thead className="table-row-group">
            <tr>{blk.head.map((h, k) => <th key={k} style={{ borderTop: rule, borderBottom: rule, fontWeight: 400, fontSize: "10pt", padding: "3px 6px", textAlign: al(blk.align[k]) }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {blk.rows.map((r, k) => (
              <tr key={k} className="break-inside-avoid align-top">
                {r.map((c, j) => (
                  <td key={j} style={{ padding: "5px 6px 4px" }}>
                    {c.map((p, n) => <div key={n} className="whitespace-pre-wrap break-words" style={{ ...paraStyle(p), textAlign: p.c ? "center" : al(blk.align[j]), padding: 0 }}>{p.text || "\u00A0"}</div>)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    if (blk.t === "sigline") {
      return (
        <div key={i} className="mt-4 flex break-inside-avoid gap-9">
          {blk.boxes.map((bx, k) => (
            <div key={k} className="flex flex-1 flex-col justify-end text-[10px]">
              <div style={{ minHeight: bx.image ? STAMP_MAX.h : 60, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
                {bx.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`data:${bx.image.mime};base64,${Buffer.from(bx.image.bytes).toString("base64")}`} alt="Company stamp and signature" style={{ width: fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h).w, height: fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h).h }} />
                )}
              </div>
              <div className="border-t-[1.5px] border-black pt-1 text-[10pt] font-bold">{bx.label}</div>
              {bx.lines.map((l, j) => <div key={j} className="mt-0.5 break-words text-[9pt]">{l}</div>)}
            </div>
          ))}
        </div>
      );
    }
    if (blk.t === "panel") {
      const total = blk.widths.reduce((a, c) => a + c, 0);
      const bd = blk.plain ? "none" : "1.5px solid #000";
      return (
        <table key={i} className="w-full table-fixed border-collapse" style={{ border: bd }}>
          <colgroup>{blk.widths.map((w, k) => <col key={k} style={{ width: `${(w / total) * 100}%` }} />)}</colgroup>
          {blk.heads && (
            <thead className="table-row-group">
              <tr>{blk.heads.map((h, k) => <th key={k} style={{ border: bd, background: h.bg ? `#${h.bg}` : undefined, fontSize: "12pt", padding: "3px 6px" }}>{h.text}</th>)}</tr>
            </thead>
          )}
          <tbody>
            <tr>
              {blk.cells.map((c, k) => (
                <td key={k} className="align-top" style={{ border: bd, padding: "4px 0" }}>
                  {c.map((p, j) => (
                    <div key={j} className="whitespace-pre-line break-words" style={{ ...paraStyle(p), padding: "0 6px" }}>
                      {p.hl ? <span style={{ background: `#${p.hl}` }}>{p.text}</span> : p.text}
                    </div>
                  ))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      );
    }
    if (blk.t === "kv") {
      const wide = (k: string) => k === "Customer" || k === "Venue" || k.startsWith("Delivery Address");
      const rows: [string, string][][] = [];
      let pend: [string, string][] = [];
      for (const r of blk.rows) {
        if (wide(r[0])) {
          if (pend.length) rows.push(pend);
          pend = [];
          rows.push([r]);
        } else {
          pend.push(r);
          if (pend.length === 2) {
            rows.push(pend);
            pend = [];
          }
        }
      }
      if (pend.length) rows.push(pend);
      return (
        <div key={i} className="mt-3">
          {blk.title && <div className="mb-1 text-[11px] font-bold uppercase text-gray-800">{blk.title}</div>}
          <table className="w-full table-fixed border-collapse">
            <colgroup><col style={{ width: "17%" }} /><col style={{ width: "33%" }} /><col style={{ width: "17%" }} /><col style={{ width: "33%" }} /></colgroup>
            <tbody>
              {rows.map((r, k) =>
                r.length === 1 && wide(r[0][0]) ? (
                  <tr key={k}><th className={`${label} text-left`}>{r[0][0]}</th><td className={`${cell} whitespace-pre-line`} colSpan={3}>{r[0][1]}</td></tr>
                ) : (
                  <tr key={k}>
                    <th className={`${label} text-left`}>{r[0][0]}</th><td className={`${cell} whitespace-pre-line break-words`}>{r[0][1]}</td>
                    <th className={`${label} text-left`}>{r[1]?.[0] ?? ""}</th><td className={`${cell} whitespace-pre-line break-words`}>{r[1]?.[1] ?? ""}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      );
    }
    if (blk.t === "table") {
      const total = blk.widths.reduce((a, c) => a + c, 0);
      return (
        <div key={i} className="mt-3">
          {blk.title && <div className="mb-1 text-[11px] font-bold uppercase text-gray-800">{blk.title}</div>}
          <table className="w-full table-fixed border-collapse">
            <colgroup>{blk.widths.map((w, k) => <col key={k} style={{ width: `${(w / total) * 100}%` }} />)}</colgroup>
            <thead className="table-row-group">
              <tr>{blk.head.map((h, k) => <th key={k} className={`${cell} bg-gray-200 text-center font-bold`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {blk.rows.map((r, k) => (
                <tr key={k} className="break-inside-avoid">
                  {r.map((c, j) => <td key={j} className={`${cell} whitespace-pre-line break-words ${blk.align[j] === "r" ? "text-right" : blk.align[j] === "c" ? "text-center" : ""}`}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (blk.t === "text") {
      return (
        <div key={i} className="mt-3 break-inside-avoid">
          <div className="mb-1 text-[11px] font-bold uppercase text-gray-800">{blk.title}</div>
          <div className={`${cell} whitespace-pre-line break-words`}>{blk.body}</div>
        </div>
      );
    }
    return (
      <div key={i} className="mt-5 flex break-inside-avoid border border-gray-400">
        {blk.boxes.map((bx, k) => (
          <div key={k} className={`min-h-[110px] flex-1 p-2 text-[11px] ${k > 0 ? "border-l border-gray-400" : ""}`}>
            <div className="font-bold">{bx.label}</div>
            {bx.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:${bx.image.mime};base64,${Buffer.from(bx.image.bytes).toString("base64")}`} alt="Company stamp and signature" style={{ width: fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h).w, height: fitLogo(bx.image, STAMP_MAX.w, STAMP_MAX.h).h, display: "block", margin: "0 auto" }} />
            )}
            {bx.lines.map((l, j) => <div key={j} className={`${bx.image ? "mt-1" : "mt-5"} break-words`}>{l}</div>)}
          </div>
        ))}
      </div>
    );
  };

  const head = (
    <div className="flex items-start justify-between gap-4 border-b-2 border-gray-700 pb-2">
      <div className="min-w-[120px]">
        {logoSrc && logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoSrc} alt={`${b.name} logo`} style={{ width: logo.w, height: logo.h }} />
        ) : (
          <div className="text-[13px] font-bold text-gray-900">{b.name}</div>
        )}
      </div>
      <div className="text-right text-[10px] leading-snug text-gray-600">
        <div className="text-[14px] font-bold text-gray-900">{b.name}</div>
        {b.registrationNo && <div>Company No: {b.registrationNo}</div>}
        {b.addressLines.length ? b.addressLines.map((l, i) => <div key={i}>{l}</div>) : <div className="text-red-700">[Company address not set]</div>}
        {b.contactLine && <div>{b.contactLine}</div>}
        {b.headerNote && <div>{b.headerNote}</div>}
      </div>
    </div>
  );

  const doHead = (
    <div className="flex items-start">
      <div className="w-[120px] shrink-0">
        {logoSrc && logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoSrc} alt={`${b.name} logo`} style={{ width: fitLogo(b.logo!, 110, 72).w, height: fitLogo(b.logo!, 110, 72).h }} />
        )}
      </div>
      <div className="flex-1 text-center leading-snug">
        <div className="text-[15px] font-bold">{b.name.toUpperCase()}</div>
        {b.registrationNo && <div className="text-[8px]">{b.registrationNo}</div>}
        <div className={`text-[10px] ${b.addressLines.length ? "" : "text-red-700"}`}>{b.addressLines.length ? joinAddress(b.addressLines) : "[Company address not set]"}</div>
        {b.contactLine && <div className="text-[10px]">{b.contactLine}</div>}
      </div>
      <div className="w-[120px] shrink-0" />
    </div>
  );

  const centeredHead = (
    <div className="text-center">
      {logoSrc && logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc} alt={`${b.name} logo`} style={{ width: fitLogo(b.logo!, 100, 80).w, height: fitLogo(b.logo!, 100, 80).h, margin: "0 auto" }} />
      ) : (
        <div className="text-[15px] font-bold">{b.name}</div>
      )}
      <div className={`mt-1 text-[10px] leading-snug ${b.addressLines.length ? "text-gray-700" : "text-red-700"}`}>
        {(b.registrationNo ? `${b.name} (${b.registrationNo})` : b.name) + ", " + (b.addressLines.length ? joinAddress(b.addressLines) : "[Company address not set]")}
      </div>
      {b.contactLine && <div className="text-[10px] text-gray-700">{b.contactLine}</div>}
      {doc.refLine && <div className="mt-1 text-[10px] font-bold">{doc.refLine}</div>}
    </div>
  );

  return (
    <div className={`ops-sheet bg-white text-gray-900 ${forPrint ? "" : "mx-auto w-full max-w-[794px] rounded-lg border border-border p-6 shadow-sm"}`} style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <table className="w-full border-collapse">
        <thead className="table-header-group"><tr><td>{doc.letterhead === "do" ? doHead : doc.centered ? centeredHead : head}<div className="h-2" /></td></tr></thead>
        <tfoot className="table-footer-group"><tr><td><div className="h-2" /></td></tr></tfoot>
        <tbody>
          <tr>
            <td>
              {doc.titleBox ? (
                <div className="mb-3 flex justify-end"><div className="w-[190px] border-2 border-black py-0.5 text-center text-[22px] font-extrabold">{doc.title}</div></div>
              ) : (
                <div className="mb-2 text-center text-[20px] font-extrabold tracking-wide">{doc.title}</div>
              )}
              {doc.meta.length > 0 && <table className="w-full table-fixed border-collapse">
                <colgroup><col style={{ width: "19%" }} /><col style={{ width: "31%" }} /><col style={{ width: "19%" }} /><col style={{ width: "31%" }} /></colgroup>
                <tbody>
                  {Array.from({ length: Math.ceil(doc.meta.length / 2) }, (_, r) => (
                    <tr key={r}>
                      <th className={`${label} text-left`}>{doc.meta[r * 2][0]}</th><td className={`${cell} break-words`}>{doc.meta[r * 2][1]}</td>
                      <th className={`${label} text-left`}>{doc.meta[r * 2 + 1]?.[0] ?? ""}</th><td className={`${cell} break-words`}>{doc.meta[r * 2 + 1]?.[1] ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>}
              {doc.blocks.map(renderBlock)}
              <div className="mt-4 border-t border-gray-300 pt-1 text-center text-[9.5px] text-gray-600">
                {doc.footer && <div>{doc.footer}</div>}
                <div>{doc.number} | {doc.title} | Version {doc.version}</div>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
