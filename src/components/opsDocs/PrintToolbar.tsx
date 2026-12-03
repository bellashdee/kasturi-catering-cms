"use client";

import { useEffect } from "react";

/** The bar above the print page: Print, Download PDF, Close. It is not printed. With ?auto=1 the print window opens by itself. */
export function PrintToolbar({ id, auto, number }: { id: string; auto: boolean; number: string }) {
  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => window.print(), 600);
    return () => window.clearTimeout(t);
  }, [auto]);
  return (
    <div className="print:hidden sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 text-[13px]">
      <div className="font-bold text-text">Preview: {number} <span className="font-normal text-text-muted">(A4)</span></div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => window.print()} className="h-9 rounded-lg bg-primary px-4 font-semibold text-white">Print</button>
        <a href={`/api/ops-documents/${id}/export?format=pdf`} className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3.5 font-semibold text-text">Download PDF</a>
        <a href={`/api/ops-documents/${id}/export?format=docx`} className="inline-flex h-9 items-center rounded-lg border border-border-strong bg-surface px-3.5 font-semibold text-text">Word (.docx)</a>
        <button type="button" onClick={() => window.close()} className="h-9 rounded-lg border border-border-strong bg-surface px-3.5 font-semibold text-text">Close</button>
      </div>
    </div>
  );
}
