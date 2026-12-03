import { emptySource } from "@/lib/opsDocs/generate";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { loose, type SourceRow } from "@/lib/opsDocs/db";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { DocumentViewLink } from "@/components/shared/DocumentViewLink";
import { SourceEditor } from "@/components/opsDocs/SourceEditor";
import { SOURCE_KIND_LABEL, STATUS_LABEL } from "@/lib/opsDocs/types";
import { formatMalaysiaDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

/** An uploaded AutoCount quotation / invoice: what was read from it, to check and complete, and the Event / Delivery Orders made from it. */
export default async function SourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = loose(await createClient());
  const { data } = await supabase.from("doc_sources").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const src = data as SourceRow;

  const [{ data: company }, { data: orders }, { data: events }, { data: customerRows }, { data: adminIds }] = await Promise.all([
    supabase.from("companies").select("name").eq("id", src.company_id).maybeSingle(),
    supabase.from("doc_orders").select("id, kind, doc_number, status, version, is_copy, parent_id").eq("source_id", id).order("created_at"),
    supabase.from("catering_events").select("id, event_name, event_date, autocount_invoice_no").eq("company_id", src.company_id).order("event_date", { ascending: false }).limit(400),
    supabase.from("customers").select("name, contact_person, phone, email, billing_address, sales_agent").eq("company_id", src.company_id).order("name").limit(2000),
    supabase.rpc("user_admin_company_ids"),
  ]);
  const list = (orders ?? []) as { id: string; kind: "eo" | "do"; doc_number: string; status: keyof typeof STATUS_LABEL; version: number; is_copy: boolean }[];
  const orderCount = list.length;
  const isAdmin = Array.isArray(adminIds) && (adminIds as unknown[]).some((x) => (typeof x === "string" ? x : (x as { user_admin_company_ids?: string })?.user_admin_company_ids) === src.company_id);
  const activeEo = list.find((o) => o.kind === "eo" && !o.is_copy && o.status !== "cancelled") ?? null;
  const eventOptions = ((events ?? []) as { id: string; event_name: string; event_date: string; autocount_invoice_no: string | null }[]).map((e) => ({ id: e.id, label: `${e.event_date} · ${e.event_name}${e.autocount_invoice_no ? ` · ${e.autocount_invoice_no}` : ""}` }));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/catering/documents" className="text-[13px] font-semibold text-primary hover:underline">← Document Management</Link>
        <h1 className="mt-1 text-[22px] font-extrabold text-text">{SOURCE_KIND_LABEL[src.source_kind]} {src.doc_number ?? "(no number yet)"}</h1>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          {(company?.name as string) ?? ""} · uploaded {formatMalaysiaDateTime(src.created_at)}
          {src.status === "cancelled" && <span className="ml-2"><StatusBadge tone="danger">Cancelled</StatusBadge></span>}
          {src.document_id && <span className="ml-3"><DocumentViewLink documentId={src.document_id} label="View original" className="font-semibold text-primary hover:underline" /> · <DocumentViewLink documentId={src.document_id} label="Download original" download className="font-semibold text-text-secondary hover:underline" /></span>}
        </p>
      </div>
      <div className="print:hidden"><CateringSubNav /></div>

      {list.length > 0 && (
        <SectionCard title="Documents made from this one">
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {list.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3">
                <Link href={`/catering/documents/${o.id}`} className="font-bold text-primary hover:underline">{o.kind === "eo" ? "Event Order" : "Delivery Order"} {o.doc_number}</Link>
                <StatusBadge tone={o.status === "approved" || o.status === "issued" ? "success" : o.status === "cancelled" ? "danger" : o.status === "amended" || o.status === "pending_review" ? "warning" : "neutral"}>{STATUS_LABEL[o.status]}</StatusBadge>
                <span className="text-text-muted">version {o.version}{o.is_copy ? " · copy" : ""}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SourceEditor
        id={src.id}
        kind={src.source_kind}
        data={{ ...emptySource(), ...src.data }}
        notes={src.extraction_notes}
        eventId={src.event_id}
        documentId={src.document_id}
        events={eventOptions}
        customers={((customerRows ?? []) as { name: string; contact_person: string | null; phone: string | null; email: string | null; billing_address: string | null; sales_agent: string | null }[]).filter((c) => c.name)}
        existingEoId={activeEo?.id ?? null}
        cancelled={src.status === "cancelled"}
        startEditing={sp.edit === "1" || src.status === "extracted"}
        canDelete={orderCount === 0}
        isAdmin={isAdmin}
      />
    </div>
  );
}
