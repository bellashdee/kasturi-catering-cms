import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { EmptyRow } from "@/components/dashboard/SectionCard";
import { EventSummaryStatus } from "@/components/catering/EventSummaryStatus";
import { EventSummaryTools } from "@/components/catering/EventSummaryTools";
import { FILTER_INPUT, FilterField, ListFilters } from "@/components/shared/ListFilters";
import { Select } from "@/components/ui/Select";
import { EVENT_STATUS_LABEL } from "@/lib/catering/constants";
import { loadEventSummary, money, nameBlocks, type SummaryParams } from "@/lib/catering/eventSummary";

type Search = SummaryParams;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Event Summary: the events of a month as one line for each AutoCount invoice, like the monthly summary printed from AutoCount.
 * The list comes from loadEventSummary (the events of the Event Calendar, read each time), the same list the Excel file is made from.
 * The company is the one chosen at the top left (All Companies = Kasturi Indah + Signature Solution), month, status and search are kept when it changes.
 */
export default async function EventSummaryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const sp = await searchParams;
  const supabase = await createClient();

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

  const summary = await loadEventSummary(supabase, session, sp);
  if (!summary.allowed) {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <EmptyRow text="The Event Summary shows the revenue of the events: only Finance / Admin users, Ms. Nabilah, Mr. Adlan and Ms. Penny can open it." />
      </div>
    );
  }
  const { lines, total, monthLabel, month, status, q, letterhead, noInvoice, countedLines } = summary;
  const [y, m] = month.split("-").map(Number);
  const companyQuery = sp.company ? `?company=${sp.company}` : "";
  const step = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1, 12));
    return `/catering/event-summary?${new URLSearchParams({ ...(sp.company ? { company: sp.company } : {}), month: iso(d).slice(0, 7), status, ...(q ? { q } : {}) }).toString()}`;
  };

  // the date is shown once for consecutive lines of the same date (a merged cell, as in the PDF); each date takes the next shade
  const dateSpan = new Map<number, number>();
  const shade: boolean[] = [];
  for (let i = 0, band = 0; i < lines.length; ) {
    let j = i;
    while (j + 1 < lines.length && lines[j + 1].dateLabel === lines[i].dateLabel) j++;
    dateSpan.set(i, j - i + 1);
    for (let k = i; k <= j; k++) shade[k] = band % 2 === 1;
    band++;
    i = j + 1;
  }

  return (
    <div className="flex flex-col gap-5">
      <EventSummaryTools />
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
            <input name="q" defaultValue={q} placeholder="Customer, event, invoice" className={`${FILTER_INPUT} w-56`} />
          </FilterField>
        </ListFilters>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm sm:p-5 print:border-0 print:p-0 print:shadow-none">
        {/* letterhead: company name(s), address and telephone from the company records */}
        <div className="mb-5 text-center font-serif">
          <div className="text-[20px] font-bold leading-tight text-text print:text-[18px]">{letterhead.name}</div>
          {letterhead.address && <div className="mt-1 text-[12.5px] text-text-secondary print:text-[11px]">{letterhead.address}</div>}
          {letterhead.phone && <div className="text-[12.5px] text-text-secondary print:text-[11px]">TEL : {letterhead.phone}</div>}
        </div>
        <div className="mb-2 text-[15px] font-bold text-text print:text-[12.5px]">Summary of Event {monthLabel}</div>
        {noInvoice > 0 && <div className="mb-2 text-[12.5px] text-text-secondary print:hidden">{noInvoice} line{noInvoice === 1 ? "" : "s"} without an AutoCount invoice no. yet</div>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border border-text text-left text-[14px] leading-snug print:min-w-0 print:text-[12.5px]">
            <thead>
              <tr className="border-b-2 border-text bg-surface-alt text-[12.5px] font-bold text-text print:text-[11px]">
                <th className="w-10 px-3 py-3 text-center">No</th>
                <th className="px-3 py-3">Name Of Event</th>
                <th className="px-3 py-3 text-right">No of Pax</th>
                <th className="px-3 py-3 text-center">Com</th>
                <th className="px-3 py-3 text-center">Type of Serving</th>
                <th className="px-3 py-3 text-center">Date Of Event</th>
                <th className="px-3 py-3 text-right">Revenue (RM)</th>
                <th className="px-3 py-3 print:hidden">AutoCount Invoice</th>
                <th className="px-3 py-3 print:hidden">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-10 text-center text-[14px] text-text-muted">No events in {monthLabel} for this filter.</td></tr>
              ) : (
                lines.map((l, i) => {
                  const cancelled = l.status === "cancelled";
                  const span = dateSpan.get(i);
                  const band = shade[i] ? "bg-surface-alt/60" : "bg-white";
                  return (
                    <tr key={l.key} className={`align-top ${band} ${cancelled ? "text-text-muted line-through decoration-1" : "text-text"}`}>
                      <td className="px-3 py-3 text-center tabular-nums text-text-secondary">{i + 1}</td>
                      <td className="max-w-[460px] px-3 py-3">
                        <div className="flex flex-col gap-2">
                          {nameBlocks(l).map((b) => (
                            <Link key={b.id} href={`/catering/${b.id}${companyQuery}`} title="Open this event" className="group block">
                              {b.customer && <span className="block text-[14.5px] font-bold leading-snug text-text group-hover:text-primary group-hover:underline">{b.customer}</span>}
                              {b.title && <span className="mt-0.5 block text-[12.5px] leading-snug text-text-secondary group-hover:text-primary group-hover:underline">{b.title}</span>}
                            </Link>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-[14.5px] font-semibold tabular-nums">{l.pax ? l.pax.toLocaleString("en-MY") : "-"}</td>
                      <td className="px-3 py-3 text-center font-semibold">{l.company}</td>
                      <td className="px-3 py-3 text-center">{l.serving || "-"}</td>
                      {span !== undefined && (
                        <td rowSpan={span} className={`whitespace-nowrap border-x border-border px-3 py-3 text-center align-middle font-semibold text-text ${band}`}>{l.dateLabel}</td>
                      )}
                      <td className="px-3 py-3 text-right text-[14.5px] font-bold tabular-nums">{l.revenue === null ? "-" : money(l.revenue)}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium tabular-nums print:hidden">{l.invoice ?? <span className="font-semibold text-warning">No invoice yet</span>}</td>
                      <td className="px-3 py-3 print:hidden"><EventSummaryStatus eventIds={l.ids} status={l.status} label={l.customer} /></td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-text bg-surface-alt">
                <td colSpan={6} className="px-3 py-3 text-right text-[13.5px] font-extrabold uppercase tracking-wide">TOTAL REVENUE (RM){lines.length > countedLines ? " · cancelled not counted" : ""}</td>
                <td className="px-3 py-3 text-right text-[16px] font-extrabold tabular-nums">{money(total)}</td>
                <td className="print:hidden" />
                <td className="print:hidden" />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-4 text-[12px] leading-relaxed text-text-secondary print:text-[11px]">
          Com: K Kasturi Indah · SSC Signature Solution. Serving: B Buffet · P Pack Food · PP Preplated · D Dome Set · BP Buffet Pack · C Cocktail · H Serve · L Live Cooking.
        </div>
      </div>
    </div>
  );
}
