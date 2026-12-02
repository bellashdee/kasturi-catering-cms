import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PushPayload } from "@/lib/push/send";

/** Ms. Nabilah: told of every payment a sales agent keys in (and of their changes to it). */
const NABILAH = "296343b8-f5a1-4226-9d0c-41c75c99bf2a";
/** Mr. Adlan, the purchaser: sends the payment receipts to the suppliers' PIC. */
const ADLAN = "0cebe546-3d50-44e8-ab51-e23d2082e23d";
/** Who gets the phone notification of a new quotation request: Ms. Nabilah and Mr. Adlan only. */
const QUOTATION_REQUEST_NOTIFY = [NABILAH, ADLAN];
/** Who is told when a supplier has been paid, so the receipt is sent to the supplier's PIC: Mr. Adlan and Ms. Nabilah. */
const SUPPLIER_PAID_NOTIFY = [ADLAN, NABILAH];

/**
 * A supplier was paid (in full, or a part): Mr. Adlan and Ms. Nabilah get a phone notification and a notification in the dashboard bell,
 * so the receipt goes to the supplier's PIC on WhatsApp.
 */
async function supplierPaid(admin: SupabaseClient, paymentId: string, amount: unknown, paidDate: string, part: boolean, key: string): Promise<Plan> {
  const { data } = await admin.from("finance_payments").select("id, company_id, category, payee_name, amount, receipt_sent_at, companies(name)").eq("id", paymentId).maybeSingle();
  const p = data as { id: string; company_id: string; category: string; payee_name: string; amount: number; receipt_sent_at: string | null; companies?: { name?: string } | null } | null;
  if (!p || p.category !== "supplier" || p.receipt_sent_at) return null;
  const title = part ? `Supplier part-paid: send the receipt` : `Supplier paid: send the receipt`;
  const body = `${p.payee_name} · ${rm(amount ?? p.amount)}${paidDate ? ` · paid ${paidDate.split("-").reverse().join("/")}` : ""}${p.companies?.name ? ` · ${p.companies.name}` : ""} — send the receipt to the supplier's PIC on WhatsApp`;
  const url = `/finance/payments/${p.id}`;
  // the dashboard bell too (once for each payment made)
  await admin.from("priority_notifications").upsert(
    SUPPLIER_PAID_NOTIFY.map((user_id) => ({ user_id, company_id: p.company_id, item_type: "supplier_receipt", item_id: p.id, period_key: key, severity: "info", title, body, href: url })),
    { onConflict: "user_id,item_type,item_id,period_key", ignoreDuplicates: true },
  );
  return { userIds: SUPPLIER_PAID_NOTIFY, payload: { title, body, url, tag: `supplier-paid-${p.id}` } };
}

type Row = Record<string, unknown>;
export type PushEvent = { table: string; op: "INSERT" | "UPDATE"; record: Row; old: Row | null };
type Plan = { userIds: string[]; payload: PushPayload } | null;

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const rm = (v: unknown): string => `RM ${Number(v ?? 0).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Everybody except the person who did it (they know already). */
const without = (ids: string[], actor: unknown) => ids.filter((id) => id && id !== actor);

async function userIdsWithRole(admin: SupabaseClient, role: string, companyId?: string | null): Promise<string[]> {
  let q = admin.from("user_company_access").select("user_id, company_id").eq("role", role);
  if (companyId) q = q.or(`company_id.is.null,company_id.eq.${companyId}`);
  const { data } = await q;
  return [...new Set((data ?? []).map((r: Row) => str(r.user_id)))];
}

const listUserIds = async (admin: SupabaseClient, table: string): Promise<string[]> => {
  const { data } = await admin.from(table).select("user_id");
  return (data ?? []).map((r: Row) => str(r.user_id));
};

/** Who is told about this change, and what the notification says. Anything not listed here sends nothing. */
export async function planPush(event: PushEvent): Promise<Plan> {
  const admin = createAdminClient() as unknown as SupabaseClient;
  const r = event.record;
  const old = event.old;

  switch (event.table) {
    case "priority_tasks": {
      const title = str(r.title);
      if (event.op === "INSERT" || (old && old.responsible_id !== r.responsible_id)) {
        // a task given to somebody: only that person is told (not when they made it for themselves)
        return { userIds: without([str(r.responsible_id)], r.created_by), payload: { title: "New task for you", body: title, url: "/priority-centre#tasks", tag: `task-${str(r.id)}` } };
      }
      if (old && old.status !== r.status && r.status === "completed") {
        return { userIds: without([str(r.created_by)], r.completed_by), payload: { title: "Task completed", body: title, url: "/priority-centre#tasks", tag: `task-${str(r.id)}` } };
      }
      return null;
    }

    case "approvals": {
      if (event.op === "UPDATE") {
        if (!old || old.status === r.status || (r.status !== "approved" && r.status !== "rejected")) return null;
        return { userIds: [str(r.requested_by)], payload: { title: `Your request was ${r.status}`, body: str(r.module), url: "/", tag: `approval-${str(r.id)}` } };
      }
      if (r.status !== "pending") return null;
      let what = `Approval waiting for review (${str(r.module)})`;
      let extra: string[] = [];
      const relatedId = str(r.related_id);
      if (str(r.related_table) === "leave_requests" && relatedId) {
        const { data } = await admin.from("leave_requests").select("leave_type, start_date, end_date, employees(full_name, superior_user_id)").eq("id", relatedId).maybeSingle();
        const emp = (data as { employees?: { full_name?: string; superior_user_id?: string | null } } | null)?.employees;
        const name = (emp?.full_name ?? "").trim();
        if (data) what = `Leave request${name ? `: ${name}` : ""} (${str((data as Row).start_date)} to ${str((data as Row).end_date)})`;
        // the staff member's superior approves the leave: they alone are told (staff without a superior: the leave approvers)
        if (emp?.superior_user_id) return { userIds: without([emp.superior_user_id], r.requested_by), payload: { title: "Leave waiting for your approval", body: what, url: "/profile/team", tag: `approval-${str(r.id)}` } };
        return { userIds: without(await listUserIds(admin, "leave_approvers"), r.requested_by), payload: { title: "Approval waiting", body: what, url: "/priority-centre#approvals", tag: `approval-${str(r.id)}` } };
      } else if (str(r.related_table) === "overtime_records" && relatedId) {
        const { data } = await admin.from("overtime_records").select("hours, work_date, employees(full_name, superior_user_id)").eq("id", relatedId).maybeSingle();
        const emp = (data as { employees?: { full_name?: string; superior_user_id?: string | null } } | null)?.employees;
        const name = (emp?.full_name ?? "").trim();
        if (data) what = `OT request${name ? `: ${name}` : ""} (${str((data as Row).work_date)}, ${String((data as Row).hours ?? "")} h)`;
        // the staff member's superior approves the OT: they alone are told
        if (emp?.superior_user_id) return { userIds: without([emp.superior_user_id], r.requested_by), payload: { title: "OT waiting for your approval", body: what, url: "/profile/team", tag: `approval-${str(r.id)}` } };
        extra = await listUserIds(admin, "ot_approvers");
      }
      const ids = [...(await userIdsWithRole(admin, "super_admin")), ...(await userIdsWithRole(admin, "company_admin", str(r.company_id) || null)), ...extra];
      return { userIds: without(ids, r.requested_by), payload: { title: "Approval waiting", body: what, url: "/priority-centre#approvals", tag: `approval-${str(r.id)}` } };
    }

    case "payment_proof_submissions": {
      const invoice = str(r.invoice_number);
      const agent = str(r.sales_agent);
      const what = [invoice, rm(r.amount), str(r.remarks), agent].filter(Boolean).join(" · ");
      const url = "/finance/payment-proofs";
      if (event.op === "INSERT") {
        // a sales agent keyed in a payment received: Ms. Nabilah always, and the admins of the company
        const ids = [...new Set([NABILAH, ...(await userIdsWithRole(admin, "super_admin")), ...(await userIdsWithRole(admin, "company_admin", str(r.company_id) || null))])];
        return { userIds: ids, payload: { title: `Payment received${agent ? ` from ${agent}` : ""}`, body: `${what} · waiting for your check`, url, tag: `proof-${str(r.id)}` } };
      }
      // the sales agent changed or deleted it from the form: Ms. Nabilah is told (changes made by the office are not pushed)
      const byAgent = /\(sales agent\)$/.test(str(r.edited_by)) || /\(sales agent\)$/.test(str(r.deleted_by));
      if (!old || !byAgent) return null;
      if (old.status === "pending" && r.status === "deleted") {
        return { userIds: [NABILAH], payload: { title: `Payment deleted by ${agent || "the sales agent"}`, body: what, url, tag: `proof-${str(r.id)}` } };
      }
      if (r.status === "pending" && old.edited_at !== r.edited_at) {
        return { userIds: [NABILAH], payload: { title: `Payment changed by ${agent || "the sales agent"}`, body: `${what} · waiting for your check`, url, tag: `proof-${str(r.id)}` } };
      }
      return null;
    }

    case "quotation_requests": {
      // only Ms. Nabilah and Mr. Adlan are told of a new quotation request (the inbox itself stays open to everyone with access)
      const ids = QUOTATION_REQUEST_NOTIFY;
      const code = str(r.request_code);
      return { userIds: ids, payload: { title: `New quotation request${code ? ` ${code}` : ""}`, body: [str(r.customer_name), str(r.event_name)].filter(Boolean).join(" · "), url: `/catering/quotation-requests/${str(r.id)}`, tag: `qr-${str(r.id)}` } };
    }

    case "petty_cash_transactions": {
      // a staff member paid with their own money and claims it back: Ms. Penny and Ms. Nabilah (who see everybody's petty cash) pay it
      if (r.type !== "expense" || r.payment_status !== "pending_payment" || !(r.claimant_employee_id || str(r.claimant_name))) return null;
      const { data } = await admin.from("operation_petty_cash_access").select("user_id").eq("can_see_all", true);
      const ids = (data ?? []).map((x: Row) => str(x.user_id));
      return { userIds: without(ids, r.created_by), payload: { title: "Staff claim to pay", body: `${str(r.claimant_name) || "A staff member"} · ${rm(r.amount)}${str(r.description) ? ` · ${str(r.description)}` : ""}`, url: "/spending/petty-cash", tag: `claim-${str(r.id)}` } };
    }

    case "finance_payments": {
      // a supplier payment became Paid (from any page: payment page, Priority Centre, PV, checklist)
      if (event.op !== "UPDATE" || !old || old.status === "paid" || r.status !== "paid" || r.category !== "supplier") return null;
      return supplierPaid(admin, str(r.id), r.amount, str(r.paid_date), false, "paid");
    }

    case "supplier_payments": {
      // a part payment made on a supplier payment (the full settlement also turns the payment Paid: same notification, replaced)
      if (event.op !== "INSERT" || r.status !== "paid" || !str(r.finance_payment_id)) return null;
      return supplierPaid(admin, str(r.finance_payment_id), r.amount, str(r.payment_date), true, `part-${str(r.id)}`);
    }

    case "bulletin_posts": {
      // everybody who can open the company of the post (a post of no company is for everybody)
      const companyId = str(r.company_id);
      let q = admin.from("user_company_access").select("user_id");
      if (companyId) q = q.or(`company_id.is.null,company_id.eq.${companyId}`);
      const { data } = await q;
      const ids = [...new Set((data ?? []).map((x: Row) => str(x.user_id)))];
      return { userIds: without(ids, r.created_by), payload: { title: str(r.title) || "Bulletin Board", body: str(r.body).slice(0, 140), url: "/bulletin", tag: `bulletin-${str(r.id)}` } };
    }

    case "amendment": {
      // an event / quotation request amended by somebody else: the database already chose who is told (Ms. Nabilah) and wrote the text
      const ids = Array.isArray(r.user_ids) ? (r.user_ids as unknown[]).map(str).filter(Boolean) : [];
      if (ids.length === 0) return null;
      return { userIds: ids, payload: { title: str(r.title) || "Amended", body: str(r.body), url: str(r.url) || "/catering", tag: str(r.tag) || "amendment" } };
    }

    default:
      return null;
  }
}
