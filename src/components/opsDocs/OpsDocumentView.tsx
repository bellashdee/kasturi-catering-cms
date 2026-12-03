import type { Block, LayoutDoc } from "@/lib/opsDocs/layout";
import { fitLogo } from "@/lib/opsDocs/layout";

/** The document as it looks on paper (A4), drawn from the same layout as the PDF and the Word file. Used for the preview and the print page. */
export function OpsDocumentView({ doc, forPrint = false }: { doc: LayoutDoc; forPrint?: boolean }) {
  const b = doc.brand;
  const logo = b.logo ? fitLogo(b.logo, 150, 56) : null;
  const logoSrc = b.logo ? `data:${b.logo.mime};base64,${Buffer.from(b.logo.bytes).toString("base64")}` : null;
  const cell = "border border-gray-400 px-2 py-1 align-top text-[11px] leading-snug";
  const label = `${cell} bg-gray-100 font-bold`;

  const renderBlock = (blk: Block, i: number) => {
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
            {bx.lines.map((l, j) => <div key={j} className="mt-5 break-words">{l}</div>)}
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

  return (
    <div className={`ops-sheet bg-white text-gray-900 ${forPrint ? "" : "mx-auto w-full max-w-[794px] rounded-lg border border-border p-6 shadow-sm"}`} style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <table className="w-full border-collapse">
        <thead className="table-header-group"><tr><td>{head}<div className="h-2" /></td></tr></thead>
        <tfoot className="table-footer-group"><tr><td><div className="h-2" /></td></tr></tfoot>
        <tbody>
          <tr>
            <td>
              <div className="mb-2 text-center text-[20px] font-extrabold tracking-wide">{doc.title}</div>
              <table className="w-full table-fixed border-collapse">
                <colgroup><col style={{ width: "19%" }} /><col style={{ width: "31%" }} /><col style={{ width: "19%" }} /><col style={{ width: "31%" }} /></colgroup>
                <tbody>
                  {Array.from({ length: Math.ceil(doc.meta.length / 2) }, (_, r) => (
                    <tr key={r}>
                      <th className={`${label} text-left`}>{doc.meta[r * 2][0]}</th><td className={`${cell} break-words`}>{doc.meta[r * 2][1]}</td>
                      <th className={`${label} text-left`}>{doc.meta[r * 2 + 1]?.[0] ?? ""}</th><td className={`${cell} break-words`}>{doc.meta[r * 2 + 1]?.[1] ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
