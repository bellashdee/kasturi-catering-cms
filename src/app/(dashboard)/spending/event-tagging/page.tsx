import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { resolveCompanyScope } from "@/lib/companyScope";
import { onlyCatering } from "@/lib/cateringCompanies";
import { todayInMalaysia } from "@/lib/format";
import { formatRM } from "@/lib/finance/payments";
import { pettyCashAccess } from "@/lib/pettyCash/access";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";
import { readSort, sortBy } from "@/lib/listSort";
import { SoftHeader, SoftPage } from "@/components/ui/Soft";
import { SpendingSubNav } from "@/components/spending/SpendingSubNav";
import { FILTER_INPUT, FilterField, ListFilters } from "@/components/shared/ListFilters";
import { Select } from "@/components/ui/Select";
import { DocumentViewLink } from "@/components/shared/DocumentViewLink";
import { StatusBadge } from "@/components/StatusBadge";
import { AutoCountTagCell } from "@/components/spending/AutoCountTagCell";

const SORTS = { date: "Date", person: "Staff", amount: "Amount", source: "Petty cash / claim", event: "AutoCount no." };
const MONTH_RE = /^\d{4}-\d{2}$/;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => {
  const d = new Date(`${s}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const dmy = (s: string) => s.split("-").reverse().join("/");

/** Monday of ISO week `w` of year `y`. */
function weekMonday(y: number, w: number): string {
  const jan4 = new Date(Date.UTC(y, 0, 4, 12));
  const back = (jan4.getUTCDay() + 6) % 7;
  jan4.setUTCDate(jan4.getUTCDate() - back + (w - 1) * 7);
  return iso(jan4);
}
/** The ISO week ("2026-W49") of a date. */
function isoWeekOf(s: string): string {
  const d = new Date(`${s}T12:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4, 12));
  const week = 1 + Math.round(((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

type Row = {
  key: string;
  source: "petty_cash" | "claim";
  id: string;
  date: string;
  person: string;
  companyName: string;
  what: string;
  invoiceNo: string | null;
  amount: number;
  docs: string[];
  autoCountNo: string | null;
  eventName: string | null;
  eventId: string | null;
  claimStatus: string | null;
};

/**
 * Everyone's petty cash spending and staff claims in one list (a week or a month), for Mr. Adlan (and Ms. Penny / Ms. Nabilah) to key in the
 * AutoCount Invoice No. of the event each was for, so it counts in that event's P&L.
 */
export default async function EventTaggingPage({ searchParams }: { searchParams: Promise<{ company?: string; period?: string; month?: string; week?: string; person?: string; source?: string; status?: string; q?: string; sort?: string; dir?: string }> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const supabase = await createClient();
  const { viewAll } = await pettyCashAccess(supabase, session.userId);
  const sp = await searchParams;

  if (!viewAll) {
    return (
      <SoftPage>
        <SoftHeader title="Petty Cash & Claims → Event P&L" subtitle="Everyone's spending" />
        <div className="rounded-xl border border-border bg-surface px-5 py-10 text-center text-[14px] text-text-secondary">
          Only the people who can see everyone&apos;s petty cash and claims (Ms. Penny, Ms. Nabilah and Mr. Adlan) can open this list.
        </div>
      </SoftPage>
    );
  }

  const { data: allCompanies } = await supabase.from("companies").select("id, name").order("name");
  const companies = onlyCatering(allCompanies ?? []); // catering companies only: O2 Life is a restaurant
  const { accessibleIds, targetCompanyIds } = resolveCompanyScope(session, companies, sp.company);

  // the period: a whole month (default: this month) or one week (Monday to Sunday)
  const today = todayInMalaysia();
  const period = sp.period === "week" ? "week" : "month";
  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : today.slice(0, 7);
  const weekParam = sp.week && WEEK_RE.test(sp.week) ? sp.week : isoWeekOf(today);
  let from: string;
  let to: string;
  let periodLabel: string;
  if (period === "week") {
    const [, y, w] = WEEK_RE.exec(weekParam)!;
    from = weekMonday(Number(y), Number(w));
    to = addDays(from, 6);
    periodLabel = `Week ${Number(w)} · ${dmy(from)} – ${dmy(to)}`;
  } else {
    from = `${month}-01`;
    const [y, m] = month.split("-").map(Number);
    to = iso(new Date(Date.UTC(y, m, 0, 12)));
    periodLabel = new Date(`${from}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  }

  const [pc, claims, events] = await Promise.all([
    supabase
      .from("operation_petty_cash")
      .select("id, company_id, shared_company_ids, entry_date, category, description, remarks, amount, person_name, invoice_no, document_id, extra_document_ids, autocount_invoice_no, companies(name)")
      .eq("entry_type", "expense")
      .in("company_id", accessibleIds)
      .gte("entry_date", from)
      .lte("entry_date", to)
      .limit(3000),
    supabase
      .from("petty_cash_transactions")
      .select("id, company_id, shared_company_ids, transaction_date, category, description, remarks, amount, claimant_name, person_name, invoice_no, document_id, extra_document_ids, autocount_invoice_no, payment_status, companies(name)")
      .eq("type", "expense")
      .in("company_id", accessibleIds)
      .gte("transaction_date", from)
      .lte("transaction_date", to)
      .limit(3000),
    // the events with an AutoCount Invoice No.: to show which event a number belongs to, and to offer the numbers around the period
    supabase.from("catering_events").select("id, event_name, event_date, autocount_invoice_no").in("company_id", accessibleIds).not("autocount_invoice_no", "is", null).limit(5000),
  ]);

  const eventByNo = new Map<string, { id: string; name: string; date: string }>();
  for (const e of events.data ?? []) {
    const no = autoCountNoFrom(e.autocount_invoice_no);
    if (no && !eventByNo.has(no)) eventByNo.set(no, { id: e.id, name: e.event_name, date: e.event_date });
  }
  const nearEvents = (events.data ?? [])
    .filter((e) => e.event_date >= addDays(from, -45) && e.event_date <= addDays(to, 45))
    .sort((a, b) => a.event_date.localeCompare(b.event_date));

  const inCompany = (r: { company_id: string; shared_company_ids: string[] | null }) => targetCompanyIds.includes(r.company_id) || (r.shared_company_ids ?? []).some((id) => targetCompanyIds.includes(id));
  const tag = (raw: string | null) => {
    const no = autoCountNoFrom(raw) || null;
    const ev = no ? eventByNo.get(no) : undefined;
    return { autoCountNo: no, eventName: ev ? `${ev.name} · ${dmy(ev.date)}` : null, eventId: ev?.id ?? null };
  };
  const all: Row[] = [
    ...(pc.data ?? []).filter(inCompany).map<Row>((r) => ({
      key: `p${r.id}`,
      source: "petty_cash",
      id: r.id,
      date: r.entry_date,
      person: r.person_name?.trim() || "—",
      companyName: r.companies?.name ?? "",
      what: [r.category, r.description, r.remarks].filter(Boolean).join(" · "),
      invoiceNo: r.invoice_no,
      amount: Number(r.amount),
      docs: [r.document_id, ...(r.extra_document_ids ?? [])].filter((x): x is string => !!x),
      claimStatus: null,
      ...tag(r.autocount_invoice_no),
    })),
    ...(claims.data ?? []).filter(inCompany).map<Row>((r) => ({
      key: `c${r.id}`,
      source: "claim",
      id: r.id,
      date: r.transaction_date,
      person: r.claimant_name?.trim() || r.person_name?.trim() || "—",
      companyName: r.companies?.name ?? "",
      what: [r.category, r.description, r.remarks].filter(Boolean).join(" · "),
      invoiceNo: r.invoice_no,
      amount: Number(r.amount),
      docs: [r.document_id, ...(r.extra_document_ids ?? [])].filter((x): x is string => !!x),
      claimStatus: r.payment_status,
      ...tag(r.autocount_invoice_no),
    })),
  ];

  const people = Array.from(new Set(all.map((r) => r.person))).sort((a, b) => a.localeCompare(b));
  const q = (sp.q ?? "").trim().toLowerCase();
  const status = sp.status === "tagged" || sp.status === "untagged" ? sp.status : "all";
  const source = sp.source === "petty_cash" || sp.source === "claim" ? sp.source : "all";
  const filtered = all.filter(
    (r) =>
      (!sp.person || r.person === sp.person) &&
      (source === "all" || r.source === source) &&
      (status === "all" || (status === "tagged" ? !!r.autoCountNo : !r.autoCountNo)) &&
      (!q || `${r.person} ${r.what} ${r.invoiceNo ?? ""} ${r.autoCountNo ?? ""} ${r.eventName ?? ""} ${r.amount.toFixed(2)}`.toLowerCase().includes(q)),
  );
  const { sort, dir } = readSort(sp, SORTS, "date", "desc");
  const rows = sortBy(filtered, sort, dir, {
    date: [(r) => r.date, (r) => r.person],
    person: [(r) => r.person, (r) => r.date],
    amount: (r) => r.amount,
    source: [(r) => r.source, (r) => r.date],
    event: [(r) => r.autoCountNo, (r) => r.date],
  });

  const sum = (list: Row[]) => list.reduce((t, r) => t + r.amount, 0);
  const tagged = filtered.filter((r) => r.autoCountNo);
  const untagged = filtered.filter((r) => !r.autoCountNo);
  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(sp.company ? { company: sp.company } : {}), period, month, week: weekParam, ...(sp.person ? { person: sp.person } : {}), ...(sp.source ? { source: sp.source } : {}), ...(sp.status ? { status: sp.status } : {}), ...patch });
    return `/spending/event-tagging?${p.toString()}`;
  };
  const step = (n: number) =>
    period === "week"
      ? href({ week: isoWeekOf(addDays(from, n * 7)) })
      : href({ month: (() => { const [y, m] = month.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1, 12)); return iso(d).slice(0, 7); })() });

  return (
    <SoftPage>
      <SoftHeader title="Petty Cash & Claims → Event P&L" subtitle="Everyone's petty cash spending and claims, to key in the event's AutoCount Invoice No." />
      <SpendingSubNav showEventTagging />

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={href({ period: "week" })} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${period === "week" ? "bg-primary text-white" : "border border-border-strong text-text"}`}>By week</Link>
        <Link href={href({ period: "month" })} className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold ${period === "month" ? "bg-primary text-white" : "border border-border-strong text-text"}`}>By month</Link>
        <span className="mx-2 h-5 w-px bg-border" />
        <Link href={step(-1)} className="rounded-lg border border-border-strong px-2.5 py-1.5 text-[13px] font-semibold">‹ Previous</Link>
        <span className="text-[14px] font-bold text-text">{periodLabel}</span>
        <Link href={step(1)} className="rounded-lg border border-border-strong px-2.5 py-1.5 text-[13px] font-semibold">Next ›</Link>
      </div>

      <ListFilters keep={{ company: sp.company, period }} sortOptions={SORTS} sort={sort} dir={dir} clearHref={`/spending/event-tagging?period=${period}`}>
        {period === "week" ? (
          <FilterField label="Week">
            <input type="week" name="week" defaultValue={weekParam} className={FILTER_INPUT} />
          </FilterField>
        ) : (
          <FilterField label="Month">
            <input type="month" name="month" defaultValue={month} className={FILTER_INPUT} />
          </FilterField>
        )}
        <FilterField label="Staff">
          <Select name="person" defaultValue={sp.person ?? ""} className={`${FILTER_INPUT} w-56`}>
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </FilterField>
        <FilterField label="Type">
          <Select name="source" defaultValue={source} className={`${FILTER_INPUT} w-40`}>
            <option value="all">Petty cash + claims</option>
            <option value="petty_cash">Petty cash only</option>
            <option value="claim">My Claims only</option>
          </Select>
        </FilterField>
        <FilterField label="AutoCount no.">
          <Select name="status" defaultValue={status} className={`${FILTER_INPUT} w-44`}>
            <option value="all">All</option>
            <option value="untagged">Not keyed in yet</option>
            <option value="tagged">Keyed in</option>
          </Select>
        </FilterField>
        <FilterField label="Search">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Item, invoice, event, amount" className={`${FILTER_INPUT} w-52`} />
        </FilterField>
      </ListFilters>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Entries", value: String(filtered.length), sub: `${filtered.filter((r) => r.source === "petty_cash").length} petty cash · ${filtered.filter((r) => r.source === "claim").length} claims` },
          { label: "Total spent", value: formatRM(sum(filtered)), sub: periodLabel },
          { label: "Counted in an event", value: formatRM(sum(tagged)), sub: `${tagged.length} with AutoCount no.` },
          { label: "Not keyed in yet", value: formatRM(sum(untagged)), sub: `${untagged.length} to check` },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{c.label}</div>
            <div className="mt-1 text-[20px] font-extrabold text-text">{c.value}</div>
            <div className="text-[11.5px] text-text-muted">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* the AutoCount numbers of the events around the period, offered while typing */}
      <datalist id="event-autocount-nos">
        {nearEvents.map((e) => <option key={e.id} value={autoCountNoFrom(e.autocount_invoice_no)}>{`${e.event_name} · ${dmy(e.event_date)}`}</option>)}
      </datalist>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
        <table className="w-full min-w-[1100px] text-left text-[12.5px]">
          <thead>
            <tr className="bg-surface-alt text-[11px] font-bold uppercase tracking-wide text-text-secondary">
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Staff</th>
              <th className="px-3 py-2">Details</th>
              <th className="px-3 py-2">Invoice / receipt</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">AutoCount Invoice No. (event)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-text-muted">No petty cash spending or claims for this period and filter.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.key} className={`align-top ${r.autoCountNo ? "" : "bg-warning-bg/30"}`}>
                  <td className="whitespace-nowrap px-3 py-2">{dmy(r.date)}</td>
                  <td className="px-3 py-2">
                    <StatusBadge tone={r.source === "petty_cash" ? "info" : "neutral"}>{r.source === "petty_cash" ? "Petty cash" : "My Claim"}</StatusBadge>
                    {r.claimStatus && <div className="mt-0.5 text-[11px] text-text-muted">{r.claimStatus === "paid" ? "Claim paid" : "Claim not paid yet"}</div>}
                  </td>
                  <td className="px-3 py-2 font-semibold text-text">{r.person}<div className="text-[11px] font-normal text-text-muted">{r.companyName}</div></td>
                  <td className="max-w-[22rem] px-3 py-2 text-text-secondary">{r.what || "—"}</td>
                  <td className="px-3 py-2">
                    {r.invoiceNo && <div className="text-[12px]">{r.invoiceNo}</div>}
                    {r.docs.length === 0 ? <span className="text-text-muted">—</span> : r.docs.map((d, i) => <div key={d}><DocumentViewLink documentId={d} label={r.docs.length > 1 ? `📷 Receipt ${i + 1}` : "📷 Receipt"} /></div>)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{formatRM(r.amount)}</td>
                  <td className="px-3 py-2">
                    <AutoCountTagCell source={r.source} id={r.id} value={r.autoCountNo} eventName={r.eventName} />
                    {r.eventId && <Link href={`/finance/event-pnl/${r.eventId}`} className="text-[11px] font-semibold text-primary hover:underline">Event P&amp;L →</Link>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11.5px] text-text-muted">
        Key in (or pick) the AutoCount Invoice No. of the event the spending was for and press Save: it is then counted as a direct cost in that event&apos;s P&amp;L.
        Only this number is changed; the entry stays with the person who keyed it in. Rows still without a number are shaded.
      </p>
    </SoftPage>
  );
}
