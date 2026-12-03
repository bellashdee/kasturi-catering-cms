import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionContext } from "@/lib/auth";
import { loose, type OrderRow } from "@/lib/opsDocs/db";
import { layoutFor } from "@/lib/opsDocs/layout";
import { getBundle, loadBrand, toLayoutRow } from "@/lib/opsDocs/queries";
import { diffOrder, syncDoWithEo } from "@/lib/opsDocs/generate";
import { KIND_LABEL, STATUS_LABEL, type DoData, type EoData } from "@/lib/opsDocs/types";
import { CateringSubNav } from "@/components/catering/CateringSubNav";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { StatusBadge } from "@/components/StatusBadge";
import { OpsDocumentView } from "@/components/opsDocs/OpsDocumentView";
import { OrderWorkspace, VersionList } from "@/components/opsDocs/OrderWorkspace";
import { formatMalaysiaDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

const tone = (s: string): "success" | "warning" | "danger" | "neutral" => (s === "approved" || s === "issued" ? "success" : s === "cancelled" ? "danger" : s === "amended" || s === "pending_review" ? "warning" : "neutral");

/** An Event Order or Delivery Order: the document, its actions, the documents it belongs with, and its full history. */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionContext();
  if (!session) redirect("/login");
  const { id } = await params;
  const supabase = loose(await createClient());
  const bundle = await getBundle(supabase, id);
  if (!bundle) notFound();
  const { order, source, versions, related, event, companyName } = bundle;

  const [brand, { data: admin }] = await Promise.all([loadBrand(supabase, order.company_id), supabase.rpc("user_is_company_admin", { target_company_id: order.company_id })]);
  const layout = layoutFor(toLayoutRow(order), brand);

  // a Delivery Order follows its Event Order: is it behind?
  let doStale = false;
  let eoApproved = false;
  let parent: OrderRow | null = null;
  if (order.kind === "do" && order.parent_id) {
    const { data: p } = await supabase.from("doc_orders").select("*").eq("id", order.parent_id).maybeSingle();
    parent = (p as OrderRow) ?? null;
    if (parent) {
      eoApproved = parent.status === "approved" || parent.status === "issued";
      const next = syncDoWithEo(order.data as DoData, parent.data as EoData, parent.doc_number);
      doStale = diffOrder(order.data as unknown as Record<string, unknown>, next as unknown as Record<string, unknown>).length > 0;
    }
  }
  const hasDo = order.kind === "eo" ? related.some((r) => r.kind === "do" && !r.is_copy && r.status !== "cancelled") : false;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/catering/documents" className="text-[13px] font-semibold text-primary hover:underline">← Document Management</Link>
        <h1 className="mt-1 flex flex-wrap items-center gap-3 text-[22px] font-extrabold text-text">
          {KIND_LABEL[order.kind]} {order.doc_number}
          <StatusBadge tone={tone(order.status)}>{STATUS_LABEL[order.status]}</StatusBadge>
          <span className="text-[13px] font-semibold text-text-muted">Version {order.version}</span>
        </h1>
        <p className="mt-0.5 text-[13px] text-text-secondary">
          {companyName} · prepared by {order.prepared_by_name ?? "—"} · {formatMalaysiaDateTime(order.created_at)}
          {order.approved_by_name && <> · approved by {order.approved_by_name} · {order.approved_at ? formatMalaysiaDateTime(order.approved_at) : ""}</>}
        </p>
        {brand.missing.length > 0 && (
          <p className="mt-1 text-[12.5px] text-warning">
            The letterhead of this company has no {brand.missing.join(" and ")} yet, so the document is printed without {brand.missing.length > 1 ? "them" : "it"}.{" "}
            <Link href="/catering/documents/settings" className="font-semibold underline">Set the company letterhead</Link>
          </p>
        )}
      </div>
      <div className="print:hidden"><CateringSubNav /></div>

      <SectionCard title="Related documents">
        <ul className="flex flex-col gap-1.5 text-[13px]">
          {source && (
            <li><span className="text-text-muted">Original {source.source_kind}:</span>{" "}<Link href={`/catering/documents/source/${source.id}`} className="font-bold text-primary hover:underline">{source.doc_number ?? "(no number)"}</Link></li>
          )}
          {parent && <li><span className="text-text-muted">Event Order:</span>{" "}<Link href={`/catering/documents/${parent.id}`} className="font-bold text-primary hover:underline">{parent.doc_number}</Link> <StatusBadge tone={tone(parent.status)}>{STATUS_LABEL[parent.status]}</StatusBadge></li>}
          {related.map((r) => (
            <li key={r.id}>
              <span className="text-text-muted">{r.kind === "eo" ? "Event Order" : "Delivery Order"}{r.is_copy ? " (copy)" : ""}:</span>{" "}
              <Link href={`/catering/documents/${r.id}`} className="font-bold text-primary hover:underline">{r.doc_number}</Link> <StatusBadge tone={tone(r.status)}>{STATUS_LABEL[r.status as keyof typeof STATUS_LABEL]}</StatusBadge>
            </li>
          ))}
          {event && <li><span className="text-text-muted">Event:</span>{" "}<Link href={`/catering/${event.id}`} className="font-bold text-primary hover:underline">{event.event_name} ({event.event_date})</Link></li>}
          {!event && <li className="text-text-muted">Not linked to a catering event. Link it from the original document page.</li>}
        </ul>
      </SectionCard>

      <OrderWorkspace
        id={order.id}
        kind={order.kind}
        status={order.status}
        version={order.version}
        data={order.data}
        isAdmin={admin === true}
        doStale={doStale}
        eoApproved={eoApproved}
        hasDo={hasDo}
        preview={<OpsDocumentView doc={layout} />}
      />

      <div id="history">
        <SectionCard title={`Version History (${versions.length})`}>
          <VersionList
            orderId={order.id}
            current={order.version}
            canRestore={order.status !== "cancelled"}
            versions={versions.map((v) => ({
              id: v.id,
              versionNo: v.version_no,
              action: v.action,
              status: v.status,
              remarks: v.remarks,
              by: v.changed_by_name,
              at: formatMalaysiaDateTime(v.changed_at),
              changes: (v.changes ?? []).map((c) => ({ label: c.label, before: c.before, after: c.after })),
            }))}
          />
        </SectionCard>
      </div>
    </div>
  );
}
