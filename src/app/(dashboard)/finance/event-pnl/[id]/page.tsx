import { Fragment } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { eventPnlCompanyIds, getEventPnlDetail } from "@/lib/finance/eventPnlQueries";
import {
  ADDITIONAL_COST_TYPE_LABEL,
  ANY_DIRECT_COST_TYPE_LABEL,
  COST_BASIS_LABEL,
  DATA_FLAG_LABEL,
  directLinesOf,
  formatChange,
  formatMargin,
  REVENUE_ADDITIONS,
  REVENUE_DEDUCTIONS,
  REVENUE_TYPE_LABEL,
  VERDICT_LABEL,
  VERDICT_TONE,
} from "@/lib/finance/eventPnl";
import { formatRM } from "@/lib/finance/payments";
import { AUTOCOUNT_SOURCE_LABEL, autoCountSourceHref } from "@/lib/finance/autocountCosts";
import { EVENT_STATUS_LABEL } from "@/lib/catering/constants";
import { formatMalaysiaDateTime } from "@/lib/format";
import { EmptyRow, SectionCard } from "@/components/dashboard/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { DocumentViewLink } from "@/components/shared/DocumentViewLink";
import { AmountOrigin } from "@/components/shared/AmountOrigin";
import { TotalOrigin, type TotalPart } from "@/components/shared/TotalOrigin";
import { autoCountOrigin, billList } from "@/lib/origin/kinds";
import { FinanceAdminSubNav } from "@/components/finance/FinanceAdminSubNav";
import { AddInvoiceRevenueButton, BudgetForm, CostForm, EntryActions, PrintButton, RevenueForm } from "@/components/finance/EventPnlForms";
import { EventPettyCashAttach, type PettyCashPick } from "@/components/finance/EventPettyCashAttach";
import { pettyCashAccess } from "@/lib/pettyCash/access";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";

const money = (n: number) => formatRM(n);
const date = (d: string) => d.split("-").reverse().join("/");
const AUDIT_LABEL: Record<string, string> = {
  revenue_added: "Revenue added",
  revenue_edited: "Revenue edited",
  revenue_removed: "Revenue removed",
  cost_added: "Cost added",
  cost_edited: "Cost edited",
  cost_removed: "Cost removed",
  budget_saved: "Budget saved",
};

export default async function EventPnlDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const { id } = await params;
  const supabase = await createClient();

  const detail = await getEventPnlDetail(supabase, id);
  if (!detail) notFound();
  const { event, pnl } = detail;

  const allowed = (await eventPnlCompanyIds(supabase, [event.company_id])).length > 0;
  if (!allowed) {
    return (
      <div className="flex flex-col gap-5">
        <FinanceAdminSubNav />
        <EmptyRow text="Event P&L holds confidential event financial records and is only available to Finance / Admin users of the company." />
      </div>
    );
  }

  // every change to this event's revenue, costs and budget is logged against the event itself, so removed entries stay in the history
  const { data: auditRows } = await supabase.from("task_audit_log").select("*").eq("related_table", "event_pnl").eq("related_id", id).order("created_at", { ascending: false }).limit(100);
  const actorIds = Array.from(new Set((auditRows ?? []).map((a) => a.performed_by).filter((x): x is string => !!x)));
  const actors = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", actorIds);
    for (const p of people ?? []) actors.set(p.id, p.full_name);
  }

  // everyone's petty cash spending, for whoever may see it all (Ms. Penny, Ms. Nabilah, Mr. Adlan): attach it to this event
  const { viewAll: pettyViewAll } = await pettyCashAccess(supabase, session.userId);
  let petty: { eventNo: string; attached: PettyCashPick[]; available: PettyCashPick[] } | null = null;
  if (pettyViewAll) {
    const { data: ev } = await supabase.from("catering_events").select("autocount_invoice_no, event_date").eq("id", id).maybeSingle();
    const eventNo = autoCountNoFrom(ev?.autocount_invoice_no);
    const around = (days: number) => {
      const d = new Date(`${ev?.event_date ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() + days);
      return d.toISOString().slice(0, 10);
    };
    const { data: pc } = await supabase
      .from("operation_petty_cash")
      .select("id, company_id, shared_company_ids, entry_date, amount, description, category, person_name, document_id, autocount_invoice_no, companies(name)")
      .eq("entry_type", "expense")
      .gte("entry_date", around(-60))
      .lte("entry_date", around(30))
      .order("entry_date", { ascending: false })
      .limit(500);
    const sameCompany = (r: { company_id: string; shared_company_ids: string[] | null }) => r.company_id === event.company_id || (r.shared_company_ids ?? []).includes(event.company_id);
    const pick = (r: NonNullable<typeof pc>[number]): PettyCashPick => ({
      id: r.id,
      date: r.entry_date,
      person: r.person_name?.trim() || "—",
      description: [r.category, r.description].filter(Boolean).join(" · "),
      amount: Number(r.amount),
      documentId: r.document_id,
      companyName: r.companies?.name ?? "",
    });
    const rows = (pc ?? []).filter(sameCompany);
    petty = {
      eventNo,
      attached: eventNo ? rows.filter((r) => autoCountNoFrom(r.autocount_invoice_no) === eventNo).map(pick) : [],
      available: rows.filter((r) => !autoCountNoFrom(r.autocount_invoice_no)).map(pick),
    };
  }

  const countedInvoiceIds = new Set(detail.revenue.map((r) => r.customer_invoice_id).filter(Boolean));
  const supplierOptions = detail.availableSupplierInvoices.map((s) => ({
    id: s.id,
    invoice_number: s.invoice_number,
    amount: s.amount,
    invoice_date: s.invoice_date,
    supplierName: s.suppliers?.name ?? "Supplier",
    items: s.supplier_invoice_items.map((i) => ({ item_name: i.item_name, uom: i.uom, quantity: Number(i.quantity), line_total: Number(i.line_total) })),
  }));
  const estimated = detail.costs.filter((c) => c.cost_basis === "estimated");
  const b = detail.budgetComparison;
  const na = <span className="text-text-muted">Budget not set</span>;

  // the records behind each P&L line: tapping a line's amount lists them, tapping one opens its bill
  const isDeduction = (t: string) => (REVENUE_DEDUCTIONS as readonly string[]).includes(t);
  const revenueParts = (types?: readonly string[]): TotalPart[] =>
    detail.revenue.filter((r) => !types || types.includes(r.entry_type)).map((r) => ({ group: `Revenue · ${REVENUE_TYPE_LABEL[r.entry_type] ?? r.entry_type}`, amount: (isDeduction(r.entry_type) && !types ? -1 : 1) * Number(r.amount), date: r.entry_date, label: r.description, origin: { kind: "event_revenue_entry" as const, id: r.id }, billIds: billList(r.document_id) }));
  const costLabel = (t: string) => ANY_DIRECT_COST_TYPE_LABEL[t] ?? ADDITIONAL_COST_TYPE_LABEL[t] ?? t;
  const entryParts = (cls: "direct" | "additional"): TotalPart[] =>
    detail.costs.filter((c) => c.cost_class === cls && c.cost_basis === "actual").map((c) => ({ group: `Cost entry · ${costLabel(c.cost_type)}`, amount: Number(c.amount), date: c.cost_date, label: [c.supplier_name, c.reference_no, c.description].filter(Boolean).join(" · "), origin: { kind: "event_cost_entry" as const, id: c.id }, billIds: billList(c.document_id) }));
  const directParts: TotalPart[] = [
    ...entryParts("direct"),
    ...detail.autoCountCosts.map((s) => ({ group: `AutoCount no. · ${AUTOCOUNT_SOURCE_LABEL[s.source]}`, amount: s.amount, date: s.date, label: [s.partyName, s.reference, s.autoCountNo].filter(Boolean).join(" · "), origin: autoCountOrigin(s.source, s.id) })),
    ...detail.sheetRows.filter((r) => r.total > 0).map((r) => ({ group: "Catering event costing sheet", amount: r.total, date: event.event_date, label: event.event_name, origin: { kind: "event_costing" as const, id: r.id }, billIds: [] })),
  ];
  const additionalParts = entryParts("additional");
  const profitParts: TotalPart[] = [...revenueParts(), ...directParts.map((p) => ({ ...p, amount: -p.amount })), ...additionalParts.map((p) => ({ ...p, amount: -p.amount }))];

  const line = (labelText: string, value: number, opts?: { bold?: boolean; negative?: boolean; parts?: TotalPart[]; explain?: string }) => (
    <div className={`flex items-center justify-between py-1.5 text-[13.5px] ${opts?.bold ? "font-extrabold text-text" : "text-text-secondary"}`}>
      <span>{labelText}</span>
      <span className={opts?.bold ? (value < 0 ? "text-danger" : "text-text") : "font-semibold text-text"}>
        {opts?.parts ? (
          <TotalOrigin total={value} parts={opts.parts} title={labelText} explain={opts.explain} text={opts?.negative ? `− ${money(value)}` : money(value)} />
        ) : opts?.negative ? `− ${money(value)}` : money(value)}
      </span>
    </div>
  );

  // the cost entries by category (never combined), A to Z; each category shows the total of its actual costs
  const costGroups = Array.from(
    detail.costs.reduce((m, c) => {
      const label = ANY_DIRECT_COST_TYPE_LABEL[c.cost_type] ?? ADDITIONAL_COST_TYPE_LABEL[c.cost_type] ?? c.cost_type;
      m.set(label, [...(m.get(label) ?? []), c]);
      return m;
    }, new Map<string, typeof detail.costs>()),
  )
    .map(([label, rows]) => ({ label, rows, actualTotal: rows.filter((c) => c.cost_basis === "actual").reduce((t, c) => t + Number(c.amount), 0) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="flex flex-col gap-5">
      <div className="print:hidden"><FinanceAdminSubNav /></div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/finance/event-pnl?year=${event.event_date.slice(0, 4)}&month=${Number(event.event_date.slice(5, 7))}`} className="text-[12.5px] font-semibold text-text-secondary print:hidden">← Monthly Event P&amp;L</Link>
          <h1 className="mt-1 text-[22px] font-extrabold text-text">{event.event_name}</h1>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            {detail.invoices.length > 0 ? [...new Set(detail.invoices.map((i) => i.invoice_number))].join(", ") : `${event.event_reference ?? "—"} (no invoice yet)`} · {event.companies?.name} · {date(event.event_date)} · {EVENT_STATUS_LABEL[event.status] ?? event.status}
            {event.customers?.name ? ` · ${event.customers.name}` : ""}{event.pax_count ? ` · ${event.pax_count} pax` : ""}
          </p>
          <p className="text-[11.5px] text-text-muted">Report generated {formatMalaysiaDateTime(new Date().toISOString())} · actual figures only</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <StatusBadge tone={VERDICT_TONE[pnl.verdict]}>{VERDICT_LABEL[pnl.verdict]}</StatusBadge>
          <a href={`/finance/event-pnl/export?event=${id}&format=xlsx`} className="rounded-lg border border-border-strong px-3 py-2 text-[12.5px] font-semibold text-text">Export Excel</a>
          <PrintButton />
        </div>
      </div>

      {detail.flags.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning-bg px-4 py-3 text-[12.5px] font-semibold text-warning">{detail.flags.map((f) => DATA_FLAG_LABEL[f]).join(" · ")}</div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard title="Profit & Loss">
          <div className="divide-y divide-border">
            <div className="pb-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Revenue</div>
              {REVENUE_ADDITIONS.map((k) => {
                const total = detail.revenue.filter((r) => r.entry_type === k).reduce((t, r) => t + Number(r.amount), 0);
                return total > 0 ? <div key={k}>{line(REVENUE_TYPE_LABEL[k], total, { parts: revenueParts([k]) })}</div> : null;
              })}
              {line("Gross event revenue", pnl.grossRevenue, { parts: revenueParts(REVENUE_ADDITIONS), explain: "Sales, packages, additional services and other revenue entries of the event." })}
              {REVENUE_DEDUCTIONS.map((k) => {
                const total = detail.revenue.filter((r) => r.entry_type === k).reduce((t, r) => t + Number(r.amount), 0);
                return total > 0 ? <div key={k}>{line(REVENUE_TYPE_LABEL[k], total, { negative: true, parts: revenueParts([k]) })}</div> : null;
              })}
              {line("Net event revenue", pnl.netRevenue, { bold: true, parts: revenueParts(), explain: "Gross revenue − discounts, refunds and credit notes (listed as minus)." })}
              {detail.revenueSource === "invoice" && (
                <p className="text-[11.5px] text-text-muted">Nothing is recorded in this P&amp;L yet, so the revenue is the event&apos;s invoice(s) before tax (the same figure every report uses). Record it as revenue to confirm it.</p>
              )}
              {detail.revenueSource === "quotation" && (
                <p className="text-[11.5px] text-warning">No revenue recorded and no invoice yet, so the revenue is the event&apos;s quotation amount (the same figure every report uses).</p>
              )}
            </div>
            <div className="py-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Direct costs (actual)</div>
              {directLinesOf(pnl).map(([label, amount]) => <div key={label}>{line(label, amount)}</div>)}
              {line("Total direct costs", pnl.directCosts, { bold: true, parts: directParts, explain: "Actual direct cost entries, the costs keyed in with this event's AutoCount invoice no., and the Catering event costing sheet." })}
              {pnl.fromCostingSheet > 0 && <p className="text-[11.5px] text-text-muted">Includes {money(pnl.fromCostingSheet)} from the Catering event costing sheet. Do not also enter those costs here.</p>}
            </div>
            <div className="py-2">{line("Gross profit", pnl.grossProfit, { bold: true })}</div>
            <div className="py-2">
              <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Additional event-specific expenses</div>
              {line("Total additional expenses", pnl.additionalExpenses, { parts: additionalParts })}
            </div>
            <div className="pt-2">
              {line("Net event profit", pnl.netProfit, { bold: true, parts: profitParts, explain: "Net revenue − direct costs − additional expenses. Costs are listed as minus." })}
              <div className="flex items-center justify-between py-1.5 text-[13.5px] font-extrabold text-text"><span>Profit margin</span><span>{formatMargin(pnl.margin)}</span></div>
            </div>
          </div>
          {pnl.estimatedCosts > 0 && <p className="mt-3 rounded-lg bg-surface-alt px-3 py-2 text-[12px] text-text-secondary">Estimated costs of {money(pnl.estimatedCosts)} are recorded but not included above (actual costs only).</p>}
        </SectionCard>

        <SectionCard title="Budget vs actual">
          {!b ? (
            <EmptyRow text="Budget not set for this event." />
          ) : (
            <table className="w-full text-left text-[12.5px]">
              <thead><tr className="text-[10.5px] font-bold uppercase tracking-wide text-text-muted"><th className="py-2" /><th className="py-2 text-right">Budget</th><th className="py-2 text-right">Actual</th><th className="py-2 text-right">Variance</th></tr></thead>
              <tbody>
                {([["Revenue", b.revenue], ["Costs (direct + additional)", b.costs], ["Profit", b.profit]] as const).map(([name, l]) => (
                  <tr key={name} className="border-t border-border">
                    <td className="py-2 font-semibold text-text">{name}</td>
                    <td className="py-2 text-right">{l.budgeted === null ? na : money(l.budgeted)}</td>
                    <td className="py-2 text-right">{money(l.actual)}</td>
                    <td className="py-2 text-right">{l.variance === null ? "—" : `${money(l.variance)} (${formatChange(l.variancePct)})`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <details className="mt-4 print:hidden">
            <summary className="cursor-pointer text-[13px] font-semibold text-primary">{b ? "Edit budget" : "Set budget"}</summary>
            <div className="mt-3"><BudgetForm eventId={id} budget={detail.budget} /></div>
          </details>
        </SectionCard>
      </div>

      <SectionCard title={`Revenue entries (${detail.revenue.length})`}>
        {detail.revenue.length === 0 ? <EmptyRow text="No revenue recorded for this event yet." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12.5px]">
              <thead><tr className="text-[10.5px] font-bold uppercase tracking-wide text-text-muted"><th className="py-2">Date</th><th className="py-2">Type</th><th className="py-2">Description</th><th className="py-2 text-right">Amount</th><th className="py-2 print:hidden" /></tr></thead>
              <tbody>
                {detail.revenue.map((r) => (
                  <tr key={r.id} className="border-t border-border align-top">
                    <td className="py-2 text-text-secondary">{date(r.entry_date)}</td>
                    <td className="py-2 font-semibold text-text">{REVENUE_TYPE_LABEL[r.entry_type]}</td>
                    <td className="py-2 text-text-secondary">{r.description ?? "—"}{r.notes ? <div className="text-[11.5px] text-text-muted">{r.notes}</div> : null}{r.document_id && <div><DocumentViewLink documentId={r.document_id} label="📎 Document" /></div>}</td>
                    <td className={`py-2 text-right font-semibold ${(REVENUE_DEDUCTIONS as readonly string[]).includes(r.entry_type) ? "text-danger" : "text-text"}`}><AmountOrigin origin={{ kind: "event_revenue_entry", id: r.id }} billIds={billList(r.document_id)} text={`${(REVENUE_DEDUCTIONS as readonly string[]).includes(r.entry_type) ? "− " : ""}${money(Number(r.amount))}`} /></td>
                    <td className="py-2 text-right"><EntryActions kind="revenue" entry={r} eventId={id} companyId={event.company_id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {detail.invoices.length > 0 && (
          <div className="mt-4 rounded-lg border border-border p-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">Customer invoices linked to this event</div>
            <p className="text-[11.5px] text-text-muted">An issued invoice is not revenue until you count it here (amount before tax). Payments received are never added as revenue.</p>
            <ul className="mt-2 divide-y divide-border text-[12.5px]">
              {detail.invoices.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span><Link href={`/finance/invoices/${i.id}`} className="font-semibold text-text hover:text-primary">{i.invoice_number}</Link> · {date(i.invoice_date)} · <AmountOrigin origin={{ kind: "customer_invoice", id: i.id }} billIds={billList(i.document_id)} text={money(Number(i.amount))} /> · {i.status}</span>
                  {countedInvoiceIds.has(i.id) ? <StatusBadge tone="success">Counted as revenue</StatusBadge> : <span className="print:hidden"><AddInvoiceRevenueButton eventId={id} invoiceId={i.id} /></span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <details className="mt-4 print:hidden">
          <summary className="cursor-pointer text-[13px] font-semibold text-primary">+ Add revenue / discount / refund / credit note</summary>
          <div className="mt-3"><RevenueForm eventId={id} /></div>
        </details>
      </SectionCard>

      {detail.autoCountCosts.length > 0 && (
        <SectionCard title={`Costs keyed in with this event's AutoCount invoice no. (${detail.autoCountCosts.length})`}>
          <p className="mb-2 text-[12px] text-text-muted">Supplier invoices, company expenses, petty cash and staff claims keyed in with the AutoCount Invoice No. of this event (or with it in their remarks), so they are counted as direct costs above (by category from the item names; what is not recognised is under Others). To change one, edit the record itself.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[12.5px]">
              <thead><tr className="text-[10.5px] font-bold uppercase tracking-wide text-text-muted"><th className="py-2">Date</th><th className="py-2">Source</th><th className="py-2">Supplier / paid by</th><th className="py-2">AutoCount no.</th><th className="py-2">Categories</th><th className="py-2 text-right">Total</th></tr></thead>
              <tbody>
                {detail.autoCountCosts.map((s) => (
                  <tr key={`${s.source}-${s.id}`} className="border-t border-border align-top">
                    <td className="py-2">{date(s.date)}</td>
                    <td className="py-2"><Link href={autoCountSourceHref(s.source, s.id)} className="font-semibold text-primary hover:underline">{AUTOCOUNT_SOURCE_LABEL[s.source]}</Link><div className="text-[11px] text-text-muted">{s.companyName}</div></td>
                    <td className="py-2">{s.partyName ?? "—"}{s.reference ? <div className="text-[11.5px]">{s.reference}</div> : null}</td>
                    <td className="py-2">{s.autoCountNo}</td>
                    <td className="py-2 text-text-secondary">{s.costs.map((c) => `${ANY_DIRECT_COST_TYPE_LABEL[c.cost_type] ?? c.cost_type} ${money(c.amount)}`).join(" · ")}</td>
                    <td className="py-2 text-right font-semibold"><AmountOrigin origin={autoCountOrigin(s.source, s.id)} text={money(s.amount)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {petty && (
        <SectionCard title="Attach petty cash spending" noPrint>
          <p className="mb-3 text-[12px] text-text-muted">
            Everyone&apos;s petty cash spending from 60 days before to 30 days after the event. Attach one and it counts as a direct cost of this event
            (it gets the event&apos;s AutoCount Invoice No.{petty.eventNo ? ` ${petty.eventNo}` : ""}); the entry itself stays with the person who spent it.
          </p>
          {petty.eventNo ? (
            <EventPettyCashAttach eventId={id} attached={petty.attached} available={petty.available} />
          ) : (
            <div className="rounded-lg border border-warning/40 bg-warning-bg px-3 py-2 text-[12.5px] text-warning">
              This event has no AutoCount Invoice No. yet. Key it in on the event (Catering → the event → Edit), then attach the petty cash here.
            </div>
          )}
        </SectionCard>
      )}

      <SectionCard title={`Cost entries (${detail.costs.length})`}>
        {detail.costs.length === 0 ? <EmptyRow text="No costs recorded for this event yet." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[12.5px]">
              <thead><tr className="text-[10.5px] font-bold uppercase tracking-wide text-text-muted"><th className="py-2">Date</th><th className="py-2">Category</th><th className="py-2">Supplier / reference</th><th className="py-2">Basis</th><th className="py-2 text-right">Total</th><th className="py-2 print:hidden" /></tr></thead>
              <tbody>
                {costGroups.map((group) => (
                  <Fragment key={group.label}>
                    <tr className="border-t-2 border-border-strong bg-surface-alt">
                      <td colSpan={4} className="py-2 pl-2 text-[12.5px] font-extrabold text-text">{group.label} <span className="font-semibold text-text-muted">· {group.rows.length} {group.rows.length === 1 ? "entry" : "entries"}</span></td>
                      <td className="py-2 text-right text-[12.5px] font-extrabold text-text"><TotalOrigin total={group.actualTotal} title={group.label} text={money(group.actualTotal)} parts={group.rows.filter((c) => c.cost_basis === "actual").map((c) => ({ group: `Cost entry · ${group.label}`, amount: Number(c.amount), date: c.cost_date, label: [c.supplier_name, c.reference_no, c.description].filter(Boolean).join(" · "), origin: { kind: "event_cost_entry" as const, id: c.id }, billIds: billList(c.document_id) }))} /></td>
                      <td />
                    </tr>
                {group.rows.map((c) => (
                  <tr key={c.id} className={`border-t border-border align-top ${c.cost_basis === "estimated" ? "bg-surface-alt text-text-muted" : ""}`}>
                    <td className="py-2">{date(c.cost_date)}</td>
                    <td className="py-2 font-semibold text-text">{group.label}<div className="text-[11px] font-normal text-text-muted">{c.cost_class === "direct" ? "Direct" : "Additional"}</div></td>
                    <td className="py-2">{c.supplier_name ?? "—"}{c.reference_no ? <div className="text-[11.5px]">{c.reference_no}</div> : null}{c.description ? <div className="text-[11.5px] text-text-muted">{c.description}</div> : null}{c.document_id && <div><DocumentViewLink documentId={c.document_id} label="📎 Document" /></div>}{c.supplier_invoice_id && <div><Link href={`/supplier-procurement/invoices/${c.supplier_invoice_id}`} className="text-[11px] font-semibold text-primary hover:underline">Linked supplier invoice →</Link></div>}</td>
                    <td className="py-2"><StatusBadge tone={c.cost_basis === "actual" ? "info" : "warning"}>{COST_BASIS_LABEL[c.cost_basis]}</StatusBadge></td>
                    <td className="py-2 text-right font-semibold"><AmountOrigin origin={{ kind: "event_cost_entry", id: c.id }} billIds={billList(c.document_id)} text={money(Number(c.amount))} /></td>
                    <td className="py-2 text-right"><EntryActions kind="cost" entry={c} eventId={id} companyId={event.company_id} /></td>
                  </tr>
                ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {estimated.length > 0 && <p className="mt-2 text-[11.5px] text-text-muted">Shaded rows are estimated costs: they are not counted in the P&amp;L.</p>}
          </div>
        )}
        <details className="mt-4 print:hidden">
          <summary className="cursor-pointer text-[13px] font-semibold text-primary">+ Add a cost</summary>
          <div className="mt-3"><CostForm eventId={id} companyId={event.company_id} supplierInvoices={supplierOptions} /></div>
        </details>
      </SectionCard>

      <SectionCard title="Audit trail" collapsed={{ count: (auditRows ?? []).length }}>
        {(auditRows ?? []).length === 0 ? <EmptyRow text="No changes recorded yet." /> : (
          <ul className="divide-y divide-border text-[12.5px]">
            {(auditRows ?? []).map((a) => (
              <li key={a.id} className="py-2">
                <div className="flex justify-between gap-3"><span className="font-semibold text-text">{AUDIT_LABEL[a.action] ?? a.action}</span><span className="text-text-muted">{formatMalaysiaDateTime(a.created_at)}</span></div>
                <div className="text-text-secondary">{a.performed_by ? actors.get(a.performed_by) ?? "User" : "System"}{a.previous_value ? ` · was: ${a.previous_value}` : ""}{a.new_value ? ` · ${a.new_value}` : ""}{a.reason ? ` · reason: ${a.reason}` : ""}</div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
