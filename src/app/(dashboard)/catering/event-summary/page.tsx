import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { resolveCompanyScope } from "@/lib/companyScope";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { EmptyRow } from "@/components/dashboard/SectionCard";
import { EventSummaryStatus } from "@/components/catering/EventSummaryStatus";
import { FILTER_INPUT, FilterField, ListFilters } from "@/components/shared/ListFilters";
import { Select } from "@/components/ui/Select";
import { EVENT_STATUS_LABEL, SERVICE_TYPE_LABEL } from "@/lib/catering/constants";
import { eventPnlCompanyIds } from "@/lib/finance/eventPnlQueries";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";
import { todayInMalaysia } from "@/lib/format";

type Search = { company?: string; month?: string; status?: string; q?: string };

/** The serving codes of the summary (as in the AutoCount summary): B buffet, P pack food, PP preplated, D dome set ... */
const SERVING_CODE: Record<string, string> = { buffet: "B", pack_food: "P", pre_plated: "PP", dome_set: "D", buffet_pack: "BP", cocktail_canape: "C", hidang: "H", live_cooking_station: "L" };
/** The company column: K Kasturi Indah, SSC Signature Solution, O2 O2 Life. */
const companyCode = (name: string) => (/kasturi/i.test(name) ? "K" : /signature/i.test(name) ? "SSC" : /o2/i.test(name) ? "O2" : name);
/** Booked: confirmed and the steps after it, and completed. */
const BOOKED = ["date_confirmed", "details_pending", "ready_for_planning", "confirmed", "in_production", "delivered", "completed"];

const MONTH_RE = /^\d{4}-\d{2}$/;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (s: string, days: number) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return iso(d); };
const dayMon = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const money = (n: number) => n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Ev = {
  id: string;
  event_name: string;
  event_date: string;
  end_date: string | null;
  pax_count: number | null;
  status: string;
  total_amount: number | null;
  service_type: string | null;
  second_service_type: string | null;
  autocount_invoice_no: string | null;
  companies: { name: string } | null;
  customers: { name: string } | null;
};

/**
 * Event Summary: the events of a month as one line for each AutoCount invoice, like the monthly summary printed from AutoCount.
 * Events billed on the same invoice are one line (their pax and amount added); an event of several days is never split by date.
 */
export default async function EventSummaryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: allCompanies } = await supabase.from("companies").select("id, name").order("name");
  const { targetCompanyIds } = resolveCompanyScope(session, allCompanies ?? [], sp.company);
  const allowedIds = await eventPnlCompanyIds(supabase, targetCompanyIds);

  const header = (
    <>
      <div>
        <div>
          <h1 className="text-[22px] font-extrabold text-text">Event Summary</h1>
          <p className="mt-0.5 text-[13px] text-text-secondary">One line for each AutoCount invoice: events on the same invoice are added together, and an event of several days is never split by date.</p>
        </div>
      </div>
      <div className="print:hidden"><CateringSubNav /></div>
    </>
  );
  if (allowedIds.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <EmptyRow text="The Event Summary shows the revenue of the events: only Finance / Admin users, Ms. Nabilah, Mr. Adlan and Ms. Penny can open it." />
      </div>
    );
  }

  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : todayInMalaysia().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = iso(new Date(Date.UTC(y, m, 0, 12)));
  const status = sp.status === "all" || (sp.status && sp.status in EVENT_STATUS_LABEL) ? sp.status : "booked";

  // a little before and after the month, so an invoice shared with an event just outside it stays one line
  const { data } = await supabase
    .from("catering_events")
    .select("id, event_name, event_date, end_date, pax_count, status, total_amount, service_type, second_service_type, autocount_invoice_no, companies(name), customers(name)")
    .in("company_id", allowedIds)
    .gte("event_date", shift(from, -45))
    .lte("event_date", shift(to, 45))
    .order("event_date")
    .limit(5000);
  const events = ((data ?? []) as unknown as Ev[]).filter((e) => (status === "booked" ? BOOKED.includes(e.status) : status === "all" ? true : e.status === status));

  // one line for each AutoCount invoice; an event without an invoice number is its own line
  const groups = new Map<string, Ev[]>();
  for (const e of events) {
    const no = autoCountNoFrom(e.autocount_invoice_no);
    const key = no ? `inv:${no}` : `ev:${e.id}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const q = (sp.q ?? "").trim().toLowerCase();
  const lines = Array.from(groups.values())
    .map((evs) => {
      const first = evs[0];
      const start = evs.reduce((a, e) => (e.event_date < a ? e.event_date : a), first.event_date);
      const end = evs.reduce((a, e) => { const last = e.end_date && e.end_date > e.event_date ? e.end_date : e.event_date; return last > a ? last : a; }, start);
      const customer = first.customers?.name?.trim() || first.event_name;
      const names = Array.from(new Set(evs.map((e) => e.event_name).filter((n) => n && n !== "-" && n.toUpperCase() !== customer.toUpperCase())));
      const serving = Array.from(new Set(evs.flatMap((e) => [e.service_type, e.second_service_type]).filter((s): s is string => !!s).map((s) => SERVING_CODE[s] ?? SERVICE_TYPE_LABEL[s] ?? s)));
      const statuses = Array.from(new Set(evs.map((e) => e.status)));
      const amounts = evs.map((e) => (e.total_amount === null ? null : Number(e.total_amount)));
      return {
        key: first.id,
        ids: evs.map((e) => e.id),
        firstId: first.id,
        customer,
        names,
        pax: evs.reduce((t, e) => t + (e.pax_count ?? 0), 0),
        company: Array.from(new Set(evs.map((e) => companyCode(e.companies?.name ?? "")))).join(" / "),
        serving: serving.join(" & "),
        start,
        end,
        invoice: autoCountNoFrom(first.autocount_invoice_no) ? first.autocount_invoice_no : null,
        revenue: amounts.every((a) => a === null) ? null : amounts.reduce<number>((t, a) => t + (a ?? 0), 0),
        status: statuses.length === 1 ? statuses[0] : statuses.includes("cancelled") ? "cancelled" : statuses[0],
      };
    })
    // the month of the line is the month of its first date
    .filter((l) => l.start >= from && l.start <= to)
    .filter((l) => !q || `${l.customer} ${l.names.join(" ")} ${l.invoice ?? ""}`.toLowerCase().includes(q))
    .sort((a, b) => a.start.localeCompare(b.start) || a.customer.localeCompare(b.customer));

  const counted = lines.filter((l) => l.status !== "cancelled");
  const total = counted.reduce((t, l) => t + (l.revenue ?? 0), 0);
  const noInvoice = lines.filter((l) => !l.invoice && l.status !== "cancelled").length;
  const monthLabel = new Date(`${from}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const step = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1, 12)); return `/catering/event-summary?${new URLSearchParams({ ...(sp.company ? { company: sp.company } : {}), month: iso(d).slice(0, 7), status }).toString()}`; };

  return (
    <div className="flex flex-col gap-5">
      {header}

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={step(-1)} className="rounded-lg border border-border-strong px-2.5 py-1.5 text-[13px] font-semibold">‹ Previous</Link>
        <span className="text-[15px] font-bold text-text">{monthLabel}</span>
        <Link href={step(1)} className="rounded-lg border border-border-strong px-2.5 py-1.5 text-[13px] font-semibold">Next ›</Link>
      </div>

      <div className="print:hidden">
        <ListFilters keep={{ company: sp.company }} clearHref="/catering/event-summary">
          <FilterField label="Month">
            <input type="month" name="month" defaultValue={month} className={FILTER_INPUT} />
          </FilterField>
          <FilterField label="Status">
            <Select name="status" defaultValue={status} className={`${FILTER_INPUT} w-52`}>
              <option value="booked">Booked (confirmed & completed)</option>
              <option value="all">All statuses</option>
              {Object.entries(EVENT_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </FilterField>
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q ?? ""} placeholder="Customer, event, invoice" className={`${FILTER_INPUT} w-56`} />
          </FilterField>
        </ListFilters>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5 print:border-0 print:p-0 print:shadow-none">
        <div className="mb-4 text-center">
          <div className="text-[18px] font-extrabold uppercase tracking-wide text-text print:text-[16px]">Summary of Event {monthLabel}</div>
          <div className="mt-1 text-[13px] text-text-secondary print:text-[11.5px]">One line for each AutoCount invoice{noInvoice ? ` · ${noInvoice} without an AutoCount invoice no. yet` : ""}</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left text-[14px] leading-snug print:min-w-0 print:text-[12.5px]">
            <thead>
              <tr className="border-y-2 border-border-strong bg-surface-alt text-[12px] font-bold uppercase tracking-wide text-text print:text-[11px]">
                <th className="w-10 px-3 py-3">No</th>
                <th className="px-3 py-3">Name of company / customer</th>
                <th className="px-3 py-3 text-right">No of pax</th>
                <th className="px-3 py-3">Com</th>
                <th className="px-3 py-3">Type of serving</th>
                <th className="px-3 py-3">Date of event</th>
                <th className="px-3 py-3">AutoCount invoice</th>
                <th className="px-3 py-3 text-right">Revenue (RM)</th>
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-10 text-center text-[14px] text-text-muted">No events in {monthLabel} for this filter.</td></tr>
              ) : (
                lines.map((l, i) => (
                  <tr key={l.key} className={`align-top odd:bg-white even:bg-surface-alt/50 hover:bg-primary/5 ${l.status === "cancelled" ? "text-text-muted line-through decoration-1" : "text-text"}`}>
                    <td className="px-3 py-3 tabular-nums text-text-secondary">{i + 1}</td>
                    <td className="max-w-[420px] px-3 py-3">
                      <Link href={`/catering/${l.firstId}`} className="text-[14.5px] font-bold leading-snug text-text hover:text-primary hover:underline">{l.customer}</Link>
                      {l.names.length > 0 && <div className="mt-0.5 text-[12.5px] leading-snug text-text-secondary">{l.names.join(" · ")}</div>}
                      {l.ids.length > 1 && <div className="mt-0.5 text-[12px] font-medium text-text-muted">{l.ids.length} events on this invoice</div>}
                    </td>
                    <td className="px-3 py-3 text-right text-[14.5px] font-semibold tabular-nums">{l.pax ? l.pax.toLocaleString("en-MY") : "-"}</td>
                    <td className="px-3 py-3 font-semibold">{l.company}</td>
                    <td className="px-3 py-3">{l.serving || "-"}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-medium">{l.end > l.start ? `${dayMon(l.start)} – ${dayMon(l.end)}` : dayMon(l.start)}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-medium tabular-nums">{l.invoice ?? <span className="font-semibold text-warning">No invoice yet</span>}</td>
                    <td className="px-3 py-3 text-right text-[14.5px] font-bold tabular-nums">{l.revenue ? money(l.revenue) : "-"}</td>
                    <td className="px-3 py-3"><EventSummaryStatus eventIds={l.ids} status={l.status} label={l.customer} /></td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-text">
                <td colSpan={7} className="px-3 py-3 text-right text-[13.5px] font-extrabold uppercase tracking-wide">Total revenue (RM){lines.length > counted.length ? " · cancelled not counted" : ""}</td>
                <td className="px-3 py-3 text-right text-[16px] font-extrabold tabular-nums">{money(total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-4 text-[12px] leading-relaxed text-text-secondary print:text-[11px]">
          Com: K Kasturi Indah · SSC Signature Solution · O2 O2 Life. Serving: B Buffet · P Pack Food · PP Preplated · D Dome Set · BP Buffet Pack · C Cocktail · H Serve · L Live Cooking.
        </div>
      </div>
    </div>
  );
}
