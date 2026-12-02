"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { logTaskAudit } from "@/lib/taskProofs/actions";
import { todayInMalaysia } from "@/lib/driverAttendance/date";

type DB = Awaited<ReturnType<typeof createClient>>;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in.");
  return { supabase, userId: user.id };
}

async function requireFinanceAdmin(supabase: DB, companyId: string, category?: string) {
  const manage = await supabase.rpc("user_can_manage_payments", { target_company_id: companyId, target_category: category ?? "" });
  const allowed = manage.error ? (await supabase.rpc("user_is_company_admin", { target_company_id: companyId })).data : manage.data;
  if (allowed !== true) throw new Error("Only Finance / Admin users of this company can change payments.");
}

function revalidatePayment(paymentId: string) {
  for (const path of ["/finance/payments", "/finance/supplier-payment", "/finance/rental-payment", "/finance/utilities-payment", "/admin", "/"]) revalidatePath(path);
  revalidatePath(`/finance/payments/${paymentId}`);
}

async function loadPayment(supabase: DB, paymentId: string) {
  const { data } = await supabase.from("finance_payments").select("id, company_id, category, status, amount, paid_date, payment_reference, proof_document_id").eq("id", paymentId).maybeSingle();
  if (!data) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, data.company_id, data.category);
  return data;
}

async function loadPart(supabase: DB, partId: string) {
  const { data: part } = await supabase.from("supplier_payments").select("id, finance_payment_id, amount, payment_date, reference_number, notes, receipt_document_id, status").eq("id", partId).maybeSingle();
  if (!part || !part.finance_payment_id || part.status !== "paid") throw new Error("This payment record was not found.");
  const payment = await loadPayment(supabase, part.finance_payment_id);
  return { part, payment };
}

/**
 * After a payment made is changed or deleted: Paid when the payments made cover the whole amount (latest date, all references),
 * otherwise back to unpaid with the balance still to pay.
 */
async function resettle(supabase: DB, paymentId: string) {
  const { data: payment } = await supabase.from("finance_payments").select("amount, status").eq("id", paymentId).maybeSingle();
  if (!payment) return;
  const { data: ledger } = await supabase.from("supplier_payments").select("amount, payment_date, reference_number, receipt_document_id").eq("finance_payment_id", paymentId).eq("status", "paid").order("payment_date");
  const rows = ledger ?? [];
  const paid = round2(rows.reduce((t, l) => t + Number(l.amount), 0));
  if (rows.length > 0 && paid >= Number(payment.amount) - 0.004) {
    const last = rows[rows.length - 1];
    await supabase
      .from("finance_payments")
      .update({ status: "paid", paid_details_pending: false, paid_date: last.payment_date, payment_reference: rows.map((l) => l.reference_number).filter(Boolean).join(", ") })
      .eq("id", paymentId);
  } else if (payment.status === "paid") {
    await supabase.from("finance_payments").update({ status: "pending", paid_details_pending: false, paid_date: null, payment_reference: null }).eq("id", paymentId);
  }
}

const DOC_LABEL = { invoice: "Invoice / agreement", proof: "Payment proof", voucher: "Payment voucher" } as const;

/** Take a document (invoice / agreement, payment proof or payment voucher) off the payment. The file stays in the records (audit), unlinked. */
export async function removePaymentDocument(paymentId: string, kind: keyof typeof DOC_LABEL): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const payment = await loadPayment(supabase, paymentId);
    const patch = kind === "invoice" ? { document_id: null } : kind === "proof" ? { proof_document_id: null } : { voucher_document_id: null };
    const { error } = await supabase.from("finance_payments").update(patch).eq("id", paymentId);
    if (error) throw error;
    await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "document_removed", newValue: `${DOC_LABEL[kind]} removed` });
    revalidatePayment(paymentId);
    return {};
  }, "Could not remove the document.");
}

/** Correct a payment made: amount, actual date, reference and note. The status follows (paid in full or not). */
export async function updatePaymentMade(partId: string, input: { amount: number; paidDate: string; reference: string; note: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { part, payment } = await loadPart(supabase, partId);
    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter the amount paid (more than 0).");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)) throw new Error("Enter the actual payment date.");
    if (input.paidDate > todayInMalaysia()) throw new Error("The payment date cannot be in the future.");
    const reference = input.reference.trim();
    if (!reference) throw new Error("Enter the payment reference.");
    const { data: others } = await supabase.from("supplier_payments").select("amount").eq("finance_payment_id", payment.id).eq("status", "paid").neq("id", partId);
    const otherPaid = round2((others ?? []).reduce((t, l) => t + Number(l.amount), 0));
    const max = round2(Number(payment.amount) - otherPaid);
    if (amount > max + 0.004) throw new Error(`The amount cannot be more than RM ${max.toFixed(2)} (the amount to pay less the other payments).`);
    const { data: done, error } = await supabase.from("supplier_payments").update({ amount, payment_date: input.paidDate, reference_number: reference, notes: input.note.trim().slice(0, 500) || null }).eq("id", partId).select("id");
    if (error) {
      if (error.code === "23505") throw new Error("This reference is already recorded against this payment.");
      throw error;
    }
    if (!done?.length) throw new Error("This payment could not be changed (no access).");
    await resettle(supabase, payment.id);
    await logTaskAudit({
      companyId: payment.company_id,
      relatedTable: "finance_payments",
      relatedId: payment.id,
      action: "payment_made_edited",
      previousValue: `RM ${Number(part.amount).toFixed(2)} on ${part.payment_date} · ref ${part.reference_number ?? "—"}`,
      newValue: `RM ${amount.toFixed(2)} on ${input.paidDate} · ref ${reference}`,
    });
    revalidatePayment(payment.id);
    return {};
  }, "Could not save the change.");
}

/** Replace (documentId) or remove (null) the receipt of a payment made. */
export async function setPaymentMadeReceipt(partId: string, documentId: string | null): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { part, payment } = await loadPart(supabase, partId);
    const { data: done, error } = await supabase.from("supplier_payments").update({ receipt_document_id: documentId }).eq("id", partId).select("id");
    if (error) throw error;
    if (!done?.length) throw new Error("The receipt could not be changed (no access).");
    // the payment's proof was this receipt: it follows
    if (payment.proof_document_id && payment.proof_document_id === part.receipt_document_id) {
      await supabase.from("finance_payments").update({ proof_document_id: documentId }).eq("id", payment.id);
    }
    await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: payment.id, action: documentId ? "receipt_replaced" : "receipt_removed", newValue: `${documentId ? "Receipt replaced" : "Receipt removed"} · payment RM ${Number(part.amount).toFixed(2)} on ${part.payment_date}` });
    revalidatePayment(payment.id);
    return {};
  }, "Could not change the receipt.");
}

/** Delete (cancel) a payment made that was keyed in by mistake: the balance comes back and the status follows; the record is kept as cancelled. */
export async function deletePaymentMade(partId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { part, payment } = await loadPart(supabase, partId);
    // kept in the records as cancelled (it no longer counts in the amount paid); the same reference can be keyed in again
    const { data: done, error } = await supabase
      .from("supplier_payments")
      .update({ status: "rejected", notes: `Cancelled (deleted) ${todayInMalaysia()}${part.notes ? ` · ${part.notes}` : ""}`.slice(0, 500) })
      .eq("id", partId)
      .select("id");
    if (error) throw error;
    if (!done?.length) throw new Error("This payment could not be deleted (no access).");
    await resettle(supabase, payment.id);
    await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: payment.id, action: "payment_made_deleted", previousValue: `RM ${Number(part.amount).toFixed(2)} on ${part.payment_date} · ref ${part.reference_number ?? "—"}`, newValue: "Payment made deleted (cancelled)" });
    revalidatePayment(payment.id);
    return {};
  }, "Could not delete the payment.");
}

/** Cancel "Mark as Paid" of a payment paid in one go (no separate payments made): it goes back to unpaid; the proof stays attached. */
export async function cancelMarkPaid(paymentId: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const payment = await loadPayment(supabase, paymentId);
    if (payment.status !== "paid") throw new Error("This payment is not marked as paid.");
    const { data: parts } = await supabase.from("supplier_payments").select("id").eq("finance_payment_id", paymentId).eq("status", "paid").limit(1);
    if ((parts ?? []).length > 0) throw new Error("This payment was paid in parts: delete the wrong payment under 'Payments made' instead.");
    const { error } = await supabase.from("finance_payments").update({ status: "pending", paid_details_pending: false, paid_date: null, payment_reference: null }).eq("id", paymentId);
    if (error) throw error;
    await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "payment_unpaid", previousValue: `paid ${payment.paid_date ?? ""} · ref ${payment.payment_reference ?? "—"}`, newValue: "Mark as Paid cancelled (back to unpaid)" });
    revalidatePayment(paymentId);
    return {};
  }, "Could not cancel Mark as Paid.");
}
