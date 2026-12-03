import { RowActions } from "@/components/opsDocs/RowActions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { onlyCatering } from "@/lib/cateringCompanies";
import { resolveCompanyScope } from "@/lib/companyScope";
import { loose, type OrderRow, type SourceRow, type VersionRow } from "@/lib/opsDocs/db";
import { DOC_STATUSES, KIND_LABEL, SOURCE_KIND_LABEL, STATUS_LABEL, type DoData, type EoData } from "@/lib/opsDocs/types";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { SectionCard, EmptyRow } from "@/components/dashboard/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { FILTER_INPUT, FilterField, ListFilters } from "@/components/shared/ListFilters";
import { Select } from "@/components/ui/Select";
import { AutoCountUpload } from "@/components/opsDocs/AutoCountUpload";
import { formatMalaysiaDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

type Search = { tab?: string; company?: string; customer?: string; event?: string; eventDate?: string; type?: string; number?: string; status?: string; month?: string; year?: string };

const TABS = [
  ["uploaded", "Uploaded Documents"],
  ["quotations", "Quotations"],
  ["invoices", "Invoices"],
  ["eo", "Event Orders"],
  ["do", "Delivery Orders"],
  ["amendments", "Pending Amendments"],
  ["approved", "Approved Documents"],
  ["history", "Document History"],
] as const;
type Tab = (typeof TABS)[number][0];

const SOURCE_STATUS: Record<string, string> = { extracted: "Uploaded", reviewed: "Reviewed", cancelled: "Cancelled" };
const tone = (s: string): "success" | "warning" | "danger" | "neutral" => (s === "approved" || s === "issued" || s === "reviewed" ? "success" : s === "cancelled" ? "danger" : s === "amended" || s === "pending_review" ? "warning" : "neutral");

type Row = { id: string; href: string; type: string; typeLabel: string; number: string; companyId: string; company: string; customer: string; event: string; eventDate: string; status: string; statusLabel: string; version: number | null; ref: string; when: string };

/** Document Management: the AutoCount documents uploaded, and the Event Orders and Delivery Orders made from them. */
export default async function DocumentManagementPage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const sp = await searchParams;
  const supabase = loose(await createClient());
  const { data: allCompanies } = await supabase.from("companies").select("id, name").order("name");
  const companies = onlyCatering((allCompanies ?? []) as { id: string; name: string }[]); // catering companies only
  const { targetCompanyIds, accessibleIds } = resolveCompanyScope(session, companies, sp.company);
  const nameOf = new Map(companies.map((c) => [c.id, c.name]));
  const tab: Tab = (TABS.map((t) => t[0]) as string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "uploaded";

  const [{ data: srcData }, { data: ordData }, { data: verData }, { data: admins }] = await Promise.all([
    supabase.from("doc_sources").select("*").in("company_id", targetCompanyIds).order("created_at", { ascending: false }).limit(1000),
    supabase.from("doc_orders").select("*").in("company_id", targetCompanyIds).order("created_at", { ascending: false }).limit(1000),
    tab === "history" ? supabase.from("doc_versions").select("*").in("company_id", targetCompanyIds).order("changed_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
    supabase.rpc("user_admin_company_ids"),
  ]);
  const sources = (srcData ?? []) as SourceRow[];
  const orders = (ordData ?? []) as OrderRow[];
  const versions = (verData ?? []) as VersionRow[];
  const isAnyAdmin = Array.isArray(admins) ? admins.length > 0 : false;

  const sourceRow = (s: SourceRow): Row => ({
    id: s.id, href: `/catering/documents/source/${s.id}`, type: s.source_kind, typeLabel: SOURCE_KIND_LABEL[s.source_kind], number: s.doc_number ?? "(no number)",
    companyId: s.company_id, company: nameOf.get(s.company_id) ?? "", customer: s.data.customerName ?? "", event: s.data.eventName ?? "", eventDate: s.data.eventDate ?? "",
    status: s.status, statusLabel: SOURCE_STATUS[s.status] ?? s.status, version: null, ref: "", when: s.updated_at,
  });
  const orderRow = (o: OrderRow): Row => {
    const d = o.data as Partial<EoData & DoData>;
    return {
      id: o.id, href: `/catering/documents/${o.id}`, type: o.kind, typeLabel: KIND_LABEL[o.kind], number: o.doc_number, companyId: o.company_id, company: nameOf.get(o.company_id) ?? "",
      customer: d.customerName ?? "", event: d.eventName ?? "", eventDate: (o.kind === "eo" ? d.eventDate : d.deliveryDate) ?? "", status: o.status, statusLabel: STATUS_LABEL[o.status], version: o.version,
      ref: o.kind === "do" ? `${d.refEoNumber ?? ""} / ${d.refNumber ?? ""}` : d.refNumber ?? "", when: o.updated_at,
    };
  };
  // the event name of a Delivery Order is the event of its Event Order
  const eventOfSource = new Map(orders.filter((o) => o.kind === "eo").map((o) => [o.source_id, (o.data as EoData).eventName]));
  const allRows: Record<Exclude<Tab, "history">, Row[]> = {
    uploaded: sources.map(sourceRow),
    quotations: sources.filter((s) => s.source_kind === "quotation").map(sourceRow),
    invoices: sources.filter((s) => s.source_kind === "invoice").map(sourceRow),
    eo: orders.filter((o) => o.kind === "eo").map(orderRow),
    do: orders.filter((o) => o.kind === "do").map((o) => ({ ...orderRow(o), event: eventOfSource.get(o.source_id) ?? "" })),
    amendments: orders.filter((o) => o.status === "amended").map(orderRow),
    approved: orders.filter((o) => o.status === "approved" || o.status === "issued").map(orderRow),
  };

  const has = (v: string, q?: string) => !q?.trim() || v.toLowerCase().includes(q.trim().toLowerCase());
  const filtered = (rows: Row[]) =>
    rows.filter((r) => {
      if (!has(r.customer, sp.customer) || !has(r.event, sp.event) || !has(r.number, sp.number)) return false;
      if (sp.type && r.type !== sp.type) return false;
      if (sp.status && r.status !== sp.status) return false;
      if (sp.eventDate && r.eventDate !== sp.eventDate) return false;
      const day = r.eventDate || r.when.slice(0, 10);
      if (sp.month && !day.startsWith(sp.month)) return false;
      if (sp.year && !day.startsWith(sp.year)) return false;
      return true;
    });

  const list = tab === "history" ? [] : filtered(allRows[tab]);
  const orderNo = new Map(orders.map((o) => [o.id, o]));
  const histRows = versions.filter((v) => has(orderNo.get(v.order_id)?.doc_number ?? "", sp.number) && has((orderNo.get(v.order_id)?.data as Partial<EoData>)?.customerName ?? "", sp.customer));
  const tabHref = (t: string) => `/catering/documents?tab=${t}${sp.company ? `&company=${sp.company}` : ""}`;
  const uploadCompanies = companies.filter((c) => accessibleIds.includes(c.id));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-extrabold text-text">Document Management</h1>
          <p className="mt-0.5 text-[13px] text-text-secondary">Upload an AutoCount quotation or invoice once. The system reads it and makes the Event Order and the Delivery Order, which you review, edit, approve, print or export to Word.</p>
        </div>
        {isAnyAdmin && <Link href="/catering/documents/settings" className="h-9 rounded-lg border border-border-strong bg-surface px-3.5 text-[13px] font-semibold leading-9 text-text hover:bg-surface-alt">Company letterhead</Link>}
      </div>
      <div className="print:hidden"><CateringSubNav /></div>

      <SectionCard title="Upload a document">
        <AutoCountUpload companies={uploadCompanies} defaultCompanyId={targetCompanyIds.length === 1 ? targetCompanyIds[0] : null} />
      </SectionCard>

      <div className="flex flex-wrap gap-1.5 print:hidden">
        {TABS.map(([k, label]) => {
          const n = k === "history" ? null : allRows[k].length;
          return (
            <Link key={k} href={tabHref(k)} className={`rounded-lg border px-3 py-1.5 text-[13px] font-semibold ${tab === k ? "border-primary bg-primary text-white" : "border-border-strong bg-surface text-text hover:bg-surface-alt"}`}>
              {label}{n !== null && <span className="ml-1.5 opacity-80">{n}</span>}
            </Link>
          );
        })}
      </div>

      <ListFilters keep={{ tab }} clearHref={tabHref(tab)}>
        <FilterField label="Company">
          <Select name="company" defaultValue={sp.company ?? ""} className={`${FILTER_INPUT} w-52`}>
            <option value="">All companies</option>
            {uploadCompanies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </FilterField>
        <FilterField label="Customer Name"><input name="customer" defaultValue={sp.customer ?? ""} className={`${FILTER_INPUT} w-44`} /></FilterField>
        <FilterField label="Event Name"><input name="event" defaultValue={sp.event ?? ""} className={`${FILTER_INPUT} w-44`} /></FilterField>
        <FilterField label="Event Date"><input type="date" name="eventDate" defaultValue={sp.eventDate ?? ""} className={`${FILTER_INPUT} w-40`} /></FilterField>
        <FilterField label="Document Type">
          <Select name="type" defaultValue={sp.type ?? ""} className={`${FILTER_INPUT} w-44`}>
            <option value="">All types</option>
            <option value="quotation">Quotation</option><option value="invoice">Invoice</option><option value="eo">Event Order</option><option value="do">Delivery Order</option>
          </Select>
        </FilterField>
        <FilterField label="Document Number"><input name="number" defaultValue={sp.number ?? ""} className={`${FILTER_INPUT} w-44`} /></FilterField>
        <FilterField label="Status">
          <Select name="status" defaultValue={sp.status ?? ""} className={`${FILTER_INPUT} w-40`}>
            <option value="">All statuses</option>
            {DOC_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            <option value="extracted">Uploaded (new)</option><option value="reviewed">Reviewed</option>
          </Select>
        </FilterField>
        <FilterField label="Month"><input type="month" name="month" defaultValue={sp.month ?? ""} className={`${FILTER_INPUT} w-40`} /></FilterField>
        <FilterField label="Year"><input type="number" name="year" min={2020} max={2100} defaultValue={sp.year ?? ""} className={`${FILTER_INPUT} w-24`} /></FilterField>
      </ListFilters>

      {tab === "history" ? (
        <SectionCard title="Document History (latest changes of every Event Order and Delivery Order)">
          {histRows.length === 0 ? <EmptyRow text="No changes recorded yet." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[13px]">
                <thead><tr className="text-left text-[12px] text-text-secondary"><th className="pb-2">When</th><th className="pb-2">Document</th><th className="pb-2">What</th><th className="pb-2">By</th><th className="pb-2">Remarks / changes</th></tr></thead>
                <tbody>
                  {histRows.map((v) => {
                    const o = orderNo.get(v.order_id);
                    return (
                      <tr key={v.id} className="border-t border-border align-top">
                        <td className="py-2 pr-3 whitespace-nowrap">{formatMalaysiaDateTime(v.changed_at)}</td>
                        <td className="py-2 pr-3"><Link href={`/catering/documents/${v.order_id}`} className="font-bold text-primary hover:underline">{o?.doc_number ?? "Document"}</Link> <span className="text-text-muted">v{v.version_no}</span></td>
                        <td className="py-2 pr-3">{v.action}</td>
                        <td className="py-2 pr-3">{v.changed_by_name ?? "—"}</td>
                        <td className="py-2 text-text-secondary">{v.remarks}{(v.changes ?? []).slice(0, 3).map((c, i) => <div key={i}>{c.label}: <span className="line-through opacity-70">{c.before}</span> → {c.after}</div>)}{(v.changes ?? []).length > 3 && <div className="text-text-muted">+{v.changes.length - 3} more</div>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : (
        <SectionCard title={`${TABS.find((t) => t[0] === tab)?.[1]} (${list.length})`}>
          {list.length === 0 ? (
            <EmptyRow text={allRows[tab].length === 0 ? (tab === "amendments" ? "No document is waiting for re-approval after an amendment." : "Nothing here yet.") : "Nothing matches these filters."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-[13px]">
                <thead><tr className="text-left text-[12px] text-text-secondary"><th className="pb-2">Type</th><th className="pb-2">Number</th><th className="pb-2">Customer</th><th className="pb-2">Event</th><th className="pb-2">Event Date</th><th className="pb-2">Company</th><th className="pb-2">Status</th><th className="pb-2">Updated</th><th className="pb-2">Actions</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={`${r.type}-${r.id}`} className="border-t border-border align-top">
                      <td className="py-2 pr-3">{r.typeLabel}</td>
                      <td className="py-2 pr-3"><Link href={r.href} className="font-bold text-primary hover:underline">{r.number}</Link>{r.version !== null && <span className="ml-1 text-text-muted">v{r.version}</span>}{r.ref && <div className="text-[12px] text-text-muted">Ref: {r.ref}</div>}</td>
                      <td className="py-2 pr-3">{r.customer || <span className="text-text-muted">—</span>}</td>
                      <td className="py-2 pr-3">{r.event || <span className="text-text-muted">—</span>}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{r.eventDate || "—"}</td>
                      <td className="py-2 pr-3">{r.company}</td>
                      <td className="py-2 pr-3"><StatusBadge tone={tone(r.status)}>{r.statusLabel}</StatusBadge></td>
                      <td className="py-2 pr-3 whitespace-nowrap text-text-muted">{formatMalaysiaDateTime(r.when)}</td>
                      <td className="py-2"><RowActions href={r.href} sourceId={r.type === "eo" || r.type === "do" ? null : r.id} status={r.status} canDelete={isAnyAdmin} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
}
