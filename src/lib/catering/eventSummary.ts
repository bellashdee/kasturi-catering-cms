import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { SessionContext } from "@/lib/auth";
import { resolveCompanyScope } from "@/lib/companyScope";
import { CATERING_COMPANY_IDS, onlyCatering } from "@/lib/cateringCompanies";
import { EVENT_STATUS_LABEL, SERVICE_TYPE_LABEL } from "@/lib/catering/constants";
import { eventPnlCompanyIds } from "@/lib/finance/eventPnlQueries";
import { autoCountNoFrom } from "@/lib/finance/autocountCosts";
import { todayInMalaysia } from "@/lib/format";
import { loose } from "@/lib/opsDocs/db";

type DB = SupabaseClient<Database>;

/** The serving codes of the summary (as in the AutoCount summary): B buffet, P pack food, PP preplated, D dome set ... */
const SERVING_CODE: Record<string, string> = { buffet: "B", pack_food: "P", pre_plated: "PP", dome_set: "D", buffet_pack: "BP", cocktail_canape: "C", hidang: "H", live_cooking_station: "L" };
/** The company column: K Kasturi Indah, SSC Signature Solution, O2 O2 Life. */
const companyCode = (name: string) => (/kasturi/i.test(name) ? "K" : /signature/i.test(name) ? "SSC" : /o2/i.test(name) ? "O2" : name);
/** Booked: confirmed and the steps after it, and completed. */
const BOOKED = ["date_confirmed", "details_pending", "ready_for_planning", "confirmed", "in_production", "delivered", "completed"];

const MONTH_RE = /^\d{4}-\d{2}$/;
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (s: string, days: number) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return iso(d); };
/** "1-Nov", as in the AutoCount summary. */
export const dayMon = (s: string) => `${Number(s.slice(8, 10))}-${MONTH_ABBR[Number(s.slice(5, 7)) - 1]}`;

export type SummaryParams = { company?: string; month?: string; status?: string; q?: string };

/** One event of a summary line: its customer and its own title (shown on the second line), with the id that opens its record. */
export type SummaryEvent = { id: string; customer: string; title: string; start: string };

export type SummaryLine = {
  key: string;
  /** the events of the line (several when they are billed on the same AutoCount invoice), by date */
  events: SummaryEvent[];
  ids: string[];
  firstId: string;
  customer: string;
  pax: number;
  company: string;
  serving: string;
  start: string;
  end: string;
  /** "1-Nov", or "1-Nov – 3-Nov" for an event of several days */
  dateLabel: string;
  invoice: string | null;
  /** null: no amount entered yet (shown as "-"); 0 is a recorded zero */
  revenue: number | null;
  status: string;
};

export type Letterhead = { name: string; address: string; phone: string };

export type EventSummary =
  | { allowed: false }
  | {
      allowed: true;
      month: string;
      monthLabel: string;
      status: string;
      q: string;
      lines: SummaryLine[];
      /** revenue of the lines that count (a cancelled line is not counted) */
      total: number;
      countedLines: number;
      noInvoice: number;
      letterhead: Letterhead;
      /** the company being viewed, for the file name */
      scopeLabel: string;
    };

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
  company_id: string;
  companies: { name: string } | null;
  customers: { name: string } | null;
};

/**
 * The second line of "Name Of Event": the title of the event, without the customer name repeated at its start
 * ("JDT FC SDN BHD (JDT 2 vs PERAK)" under the customer JDT FC SDN BHD is "JDT 2 vs PERAK"). Empty when the event has no title of its own.
 */
export function eventTitle(eventName: string, customer: string): string {
  let t = eventName.replace(/\s+/g, " ").trim();
  if (!t || t === "-") return "";
  const c = customer.replace(/\s+/g, " ").trim();
  if (t.toUpperCase() === c.toUpperCase()) return "";
  if (t.toUpperCase().startsWith(c.toUpperCase())) {
    t = t.slice(c.length).trim();
    const inner = /^\((.*)\)$/.exec(t);
    t = (inner ? inner[1] : t.replace(/^[-–:,]\s*/, "")).trim();
  }
  return t;
}

/** What one event adds to the "Name Of Event" cell: its customer (only when it is not the same as the event before it) and a line under it. */
export type NameBlock = { id: string; customer: string | null; title: string };

/**
 * The "Name Of Event" content of a line, used by the page (each block a link to its own event) and the Excel file (each block as lines of its cell).
 * Events of one invoice with the same customer show the customer once; an event with no title of its own shows its date under the customer.
 */
export function nameBlocks(line: SummaryLine): NameBlock[] {
  const many = line.events.length > 1;
  return line.events.map((e, i) => ({
    id: e.id,
    customer: i > 0 && line.events[i - 1].customer.toUpperCase() === e.customer.toUpperCase() ? null : e.customer,
    title: e.title || (many ? dayMon(e.start) : ""),
  }));
}

const caps = (s: string) => s.replace(/\s+/g, " ").trim().toUpperCase();

/**
 * Letterhead of the report: the legal names of the companies in the list (Signature Solution first, as on the printed AutoCount summary), and the
 * address and telephone from the company records. A company with no telephone of its own uses the one of the other company (one office).
 */
async function loadLetterhead(supabase: DB, companyIds: string[]): Promise<Letterhead> {
  const { data: companies } = await supabase.from("companies").select("id, name, legal_name").in("id", companyIds);
  const sorted = (companies ?? []).slice().sort((a, b) => Number(/signature/i.test(b.name)) - Number(/signature/i.test(a.name)));
  // the records of both catering companies are read: a company with no telephone of its own uses the other's (one office)
  const { data: settings } = await loose(supabase).from("doc_company_settings").select("company_id, address, phone").in("company_id", CATERING_COMPANY_IDS as string[]);
  const byCompany = new Map(((settings ?? []) as { company_id: string; address: string | null; phone: string | null }[]).map((s) => [s.company_id, s]));
  const pick = (key: "address" | "phone") => {
    for (const c of sorted) {
      const v = byCompany.get(c.id)?.[key]?.trim();
      if (v) return v;
    }
    for (const s of byCompany.values()) if (s[key]?.trim()) return s[key]!.trim();
    return "";
  };
  const address = pick("address").split(/\n+/).map((l) => l.trim().replace(/[,.\s]+$/, "")).filter(Boolean).join(", ");
  return { name: sorted.map((c) => caps(c.legal_name || c.name)).join(" & "), address: caps(address), phone: pick("phone") };
}

/**
 * The Event Summary of a month: one line for each AutoCount invoice, like the monthly summary printed from AutoCount. The page, the printed page and the
 * Excel file all read this one list, so their rows and Total Revenue are the same. It reads the events themselves (the records the Event Calendar shows),
 * every time: a change saved there is in the next summary and in the next export.
 * Events billed on the same invoice are one line (their pax and amount added); an event of several days is never split by date.
 */
export async function loadEventSummary(supabase: DB, session: SessionContext, sp: SummaryParams): Promise<EventSummary> {
  const { data: allCompanies } = await supabase.from("companies").select("id, name").order("name");
  // the two catering companies only: "All Companies" is Kasturi Indah + Signature Solution
  const { targetCompanyIds } = resolveCompanyScope(session, onlyCatering(allCompanies ?? []), sp.company);
  const allowedIds = await eventPnlCompanyIds(supabase, targetCompanyIds);
  if (allowedIds.length === 0) return { allowed: false };

  const month = sp.month && MONTH_RE.test(sp.month) ? sp.month : todayInMalaysia().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const from = `${month}-01`;
  const to = iso(new Date(Date.UTC(y, m, 0, 12)));
  const status = sp.status === "all" || (sp.status && sp.status in EVENT_STATUS_LABEL) ? (sp.status as string) : "booked";

  // a little before and after the month, so an invoice shared with an event just outside it stays one line
  const { data } = await supabase
    .from("catering_events")
    .select("id, company_id, event_name, event_date, end_date, pax_count, status, total_amount, service_type, second_service_type, autocount_invoice_no, companies(name), customers(name)")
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
  const q = (sp.q ?? "").trim();
  const needle = q.toLowerCase();
  const lines: SummaryLine[] = Array.from(groups.values())
    .map((evs) => {
      const first = evs[0];
      const start = evs.reduce((a, e) => (e.event_date < a ? e.event_date : a), first.event_date);
      const end = evs.reduce((a, e) => { const last = e.end_date && e.end_date > e.event_date ? e.end_date : e.event_date; return last > a ? last : a; }, start);
      const sorted = evs.slice().sort((a, b) => a.event_date.localeCompare(b.event_date) || a.event_name.localeCompare(b.event_name));
      const summaryEvents: SummaryEvent[] = sorted.map((e) => {
        const customer = e.customers?.name?.trim() || e.event_name;
        const name = (e.event_name ?? "").trim();
        return { id: e.id, customer, title: eventTitle(name, customer), start: e.event_date };
      });
      const serving = Array.from(new Set(evs.flatMap((e) => [e.service_type, e.second_service_type]).filter((s): s is string => !!s).map((s) => SERVING_CODE[s] ?? SERVICE_TYPE_LABEL[s] ?? s)));
      const statuses = Array.from(new Set(evs.map((e) => e.status)));
      const amounts = evs.map((e) => (e.total_amount === null ? null : Number(e.total_amount)));
      const invoice = autoCountNoFrom(first.autocount_invoice_no) ? first.autocount_invoice_no : null;
      return {
        key: first.id,
        events: summaryEvents,
        ids: evs.map((e) => e.id),
        firstId: first.id,
        customer: summaryEvents[0].customer,
        pax: evs.reduce((t, e) => t + (e.pax_count ?? 0), 0),
        company: Array.from(new Set(evs.map((e) => companyCode(e.companies?.name ?? "")))).join(" / "),
        serving: serving.join(" & "),
        start,
        end,
        dateLabel: end > start ? `${dayMon(start)} – ${dayMon(end)}` : dayMon(start),
        invoice,
        revenue: amounts.every((a) => a === null) ? null : amounts.reduce<number>((t, a) => t + (a ?? 0), 0),
        status: statuses.length === 1 ? statuses[0] : statuses.includes("cancelled") ? "cancelled" : statuses[0],
      };
    })
    // the month of the line is the month of its first date
    .filter((l) => l.start >= from && l.start <= to)
    .filter((l) => !needle || `${l.events.map((e) => `${e.customer} ${e.title}`).join(" ")} ${l.invoice ?? ""}`.toLowerCase().includes(needle))
    .sort((a, b) => a.start.localeCompare(b.start) || a.customer.localeCompare(b.customer));

  const counted = lines.filter((l) => l.status !== "cancelled");
  const monthLabel = new Date(`${from}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const scopeLabel = allowedIds.length === 1 ? ((allCompanies ?? []).find((c) => c.id === allowedIds[0])?.name ?? "Company") : "All Companies";
  return {
    allowed: true,
    month,
    monthLabel,
    status,
    q,
    lines,
    total: counted.reduce((t, l) => t + (l.revenue ?? 0), 0),
    countedLines: counted.length,
    noInvoice: lines.filter((l) => !l.invoice && l.status !== "cancelled").length,
    letterhead: await loadLetterhead(supabase, allowedIds),
    scopeLabel,
  };
}

/** The money of the report: 1,234.50 */
export const money = (n: number) => n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
