import { formatPrice } from "@/lib/format";
import type { ServingSummary } from "@/lib/catering/servingSummary";

/** All the menus of an event with their type of serving, pax and amount, summed up by type of serving, with the totals. */
export function ServingSummaryCard({ summary, invoice }: { summary: ServingSummary; invoice?: { numbers: string; amount: number } | null }) {
  if (summary.lines.length === 0) return null;
  const diff = invoice ? Math.round((summary.totalAmount - invoice.amount) * 100) / 100 : 0;
  return (
    <div className="rounded-xl border border-border bg-surface shadow-sm">
      <div className="border-b border-border px-5 py-3 text-[14px] font-bold text-text">Menus, type of serving &amp; total pax</div>
      <div className="overflow-x-auto px-5 py-3">
        <table className="w-full min-w-[640px] text-[13px]">
          <thead>
            <tr className="border-b border-border text-left text-[11px] font-bold uppercase tracking-wide text-text-muted">
              <th className="py-1.5 pr-3">Menu</th>
              <th className="py-1.5 pr-3">Type of serving</th>
              <th className="py-1.5 pr-3">Meals</th>
              <th className="py-1.5 pr-3 text-right">Pax</th>
              <th className="py-1.5 pr-3 text-right">Price / pax</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {summary.lines.map((l, i) => (
              <tr key={i} className="border-b border-border/60">
                <td className="py-1.5 pr-3 font-semibold text-text">{l.menu}</td>
                <td className="py-1.5 pr-3 text-text-secondary">{l.serving}</td>
                <td className="py-1.5 pr-3 text-text-secondary">{l.meals || "—"}</td>
                <td className="py-1.5 pr-3 text-right font-semibold text-text">{l.pax}</td>
                <td className="py-1.5 pr-3 text-right text-text-secondary">{l.price !== null ? formatPrice(l.price) : "—"}</td>
                <td className="py-1.5 text-right font-semibold text-text">{formatPrice(l.amount)}</td>
              </tr>
            ))}
            {summary.extras.map((x, i) => (
              <tr key={`x${i}`} className="border-b border-border/60">
                <td className="py-1.5 pr-3 font-semibold text-text">{x.name}</td>
                <td className="py-1.5 pr-3 text-text-secondary">Extra charge</td>
                <td className="py-1.5 pr-3 text-text-secondary">—</td>
                <td className="py-1.5 pr-3 text-right text-text-secondary">{x.quantity}</td>
                <td className="py-1.5 pr-3 text-right text-text-secondary">{formatPrice(x.unitPrice)}</td>
                <td className="py-1.5 text-right font-semibold text-text">{formatPrice(x.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">By type of serving</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {summary.byServing.map((b) => (
                <span key={b.serving} className="rounded-full bg-surface-alt px-3 py-1 text-[12.5px] font-semibold text-text">
                  {b.serving}: {b.pax} pax · {formatPrice(b.amount)}
                </span>
              ))}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[13px] font-bold text-text">Total pax: {summary.totalPax}</div>
            <div className="text-[15px] font-extrabold text-text">Total (all menus): {formatPrice(summary.totalAmount)}</div>
            {invoice && Math.abs(diff) >= 0.01 && (
              <div className="mt-1 max-w-[360px] text-[12px] font-semibold text-warning">
                AutoCount invoice {invoice.numbers}: {formatPrice(invoice.amount)} — {formatPrice(Math.abs(diff))} {diff > 0 ? "less" : "more"} than the menus. Update the invoice in AutoCount if the menus are right.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
