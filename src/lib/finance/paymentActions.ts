"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordAudit } from "@/lib/audit";
import { runAction, type ActionResult } from "@/lib/actionResult";
import type { Database } from "@/lib/supabase/types";
import { logTaskAudit } from "@/lib/taskProofs/actions";
import { todayInMalaysia } from "@/lib/driverAttendance/date";
import { buildVoucherLines, monthLabel, nextMonthStart } from "@/lib/procurement/vouchers";
import { nameKey } from "@/lib/finance/supplierMonth";
import {
  RENTAL_UTILITY_COMPANIES_LABEL,
  isRentalUtilityCompany,
  UTILITY_PROVIDER_BY_TYPE,
  maskAccount,
  type PaymentCategory,
  type UtilityType,
} from "@/lib/finance/payments";

type DB = Awaited<ReturnType<typeof createClient>>;

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in.");
  return { supabase, userId: user.id };
}

/** Finance / Admin of the company, or (for supplier payments only) a person on the supplier payment editors list. */
async function requireFinanceAdmin(supabase: DB, companyId: string, category?: string) {
  const manage = await supabase.rpc("user_can_manage_payments", { target_company_id: companyId, target_category: category ?? "" });
  let data = manage.data;
  // until the editors list is in the database, only the admin check applies
  if (manage.error) ({ data } = await supabase.rpc("user_is_company_admin", { target_company_id: companyId }));
  if (data !== true) throw new Error("Only Finance / Admin users of this company can manage payments and bank details.");
}

/** Rental and utilities belong to Signature Solution and O2 Life only. */
async function assertCategoryAllowed(supabase: DB, companyId: string, category: PaymentCategory) {
  if (category === "supplier") return;
  const { data } = await supabase.from("companies").select("name").eq("id", companyId).maybeSingle();
  if (!isRentalUtilityCompany(data?.name)) {
    throw new Error(`Rental and utilities payments are only for ${RENTAL_UTILITY_COMPANIES_LABEL}.`);
  }
}

export type PaymentInput = {
  companyId: string;
  category: PaymentCategory;
  accountId?: string;
  payeeName: string;
  bankName?: string;
  accountNo?: string;
  utilityProvider?: string;
  utilityLocation?: string;
  utilityType?: UtilityType;
  paymentOf?: string;
  /** First day of the payment / billing month (YYYY-MM-01). */
  periodMonth: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  /** Optional: a payment imported from a checklist may not have a due date yet. */
  dueDate?: string;
  priority?: "high" | "medium" | "low";
  amount: number;
  voucherNumber?: string;
  documentId?: string;
  remarks?: string;
  /** The actual payment date of a payment that is already paid (YYYY-MM-DD); ignored for a payment that is not paid yet. */
  paidDate?: string;
  /** The payment reference of a payment that is already paid; ignored for a payment that is not paid yet. */
  paymentReference?: string;
};

function validate(input: PaymentInput) {
  if (!input.payeeName?.trim()) throw new Error("Enter the payee / supplier name.");
  if (!/^\d{4}-\d{2}-01$/.test(input.periodMonth)) throw new Error("Select the payment month.");
  if (input.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) throw new Error("Enter a valid due date.");
  if (input.paidDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)) throw new Error("Enter the actual payment date.");
  if (input.paidDate && input.paidDate > todayInMalaysia()) throw new Error("The payment date cannot be in the future.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Enter the amount to pay (it must be more than 0).");
}

export type DuplicateHit = { id: string; label: string };

/**
 * Looks for an existing payment with the same company + payee + invoice/bill number + month + amount
 * (cancelled records do not exist; nothing is deleted, so every saved payment counts).
 */
export async function findDuplicatePayments(input: PaymentInput, excludeId?: string): Promise<DuplicateHit[]> {
  const { supabase } = await requireUser();
  let query = supabase
    .from("finance_payments")
    .select("id, payee_name, invoice_number, amount, status, utility_location, utility_provider")
    .eq("company_id", input.companyId)
    .eq("category", input.category)
    .eq("period_month", input.periodMonth)
    .ilike("payee_name", input.payeeName.trim());
  if (excludeId) query = query.neq("id", excludeId);
  const { data } = await query;

  return (data ?? [])
    .filter((p) => {
      const sameInvoice = (p.invoice_number ?? "").trim().toLowerCase() === (input.invoiceNumber ?? "").trim().toLowerCase();
      const sameAmount = Math.abs(Number(p.amount) - input.amount) < 0.005;
      const sameProvider = input.category !== "utility" || (p.utility_provider ?? "") === (input.utilityProvider ?? "");
      return sameInvoice && sameAmount && sameProvider;
    })
    .map((p) => ({
      id: p.id,
      label: `${p.payee_name}${p.invoice_number ? ` · ${p.invoice_number}` : ""} · RM ${Number(p.amount).toFixed(2)} · ${p.status === "paid" ? "Paid" : "Pending"}`,
    }));
}

/** Remembers the supplier / payee (and its bank details) in the reference list so it can be selected next time. */
async function rememberAccount(supabase: DB, input: PaymentInput, userId: string): Promise<string | undefined> {
  if (input.accountId) return input.accountId;
  if (input.category !== "supplier") return undefined;

  const { data: existing } = await supabase
    .from("payment_accounts")
    .select("id, bank_name, account_no")
    .eq("company_id", input.companyId)
    .eq("category", "supplier")
    .ilike("name", input.payeeName.trim())
    .maybeSingle();
  if (existing) return existing.id;

  const { data: created } = await supabase
    .from("payment_accounts")
    .insert({ company_id: input.companyId, category: "supplier", name: supplierName(input.payeeName), bank_name: input.bankName?.trim() || null, account_no: input.accountNo?.trim() || null })
    .select("id")
    .single();
  if (created) {
    await logTaskAudit({ companyId: input.companyId, relatedTable: "payment_accounts", relatedId: created.id, action: "account_created", newValue: `${input.payeeName.trim()} ${maskAccount(input.accountNo)}` });
  }
  void userId;
  return created?.id;
}

/**
 * Creates a payment after the user has reviewed and confirmed the details (typed in, or read from an uploaded
 * document). Returns the possible duplicates instead of saving when a matching record already exists.
 */
export async function createPayment(input: PaymentInput, options: { allowDuplicate?: boolean } = {}): Promise<{ id: string } | { duplicates: DuplicateHit[] }> {
  const { supabase, userId } = await requireUser();
  validate(input);
  await requireFinanceAdmin(supabase, input.companyId, input.category);
  await assertCategoryAllowed(supabase, input.companyId, input.category);

  if (!options.allowDuplicate) {
    const duplicates = await findDuplicatePayments(input);
    if (duplicates.length > 0) return { duplicates };
  }

  const accountId = await rememberAccount(supabase, input, userId);
  const { data, error } = await supabase
    .from("finance_payments")
    .insert({
      company_id: input.companyId,
      category: input.category,
      account_id: accountId ?? null,
      payee_name: input.payeeName.trim(),
      bank_name: input.bankName?.trim() || null,
      account_no: input.accountNo?.trim() || null,
      utility_provider: input.utilityProvider || (input.utilityType ? UTILITY_PROVIDER_BY_TYPE[input.utilityType] : null),
      utility_location: input.utilityLocation?.trim() || null,
      utility_type: input.utilityType ?? null,
      payment_of: input.paymentOf?.trim() || null,
      period_month: input.periodMonth,
      invoice_number: input.invoiceNumber?.trim() || null,
      invoice_date: input.invoiceDate || null,
      due_date: input.dueDate || null,
      priority: input.priority ?? null,
      amount: input.amount,
      voucher_number: input.voucherNumber?.trim() || null,
      document_id: input.documentId ?? null,
      remarks: input.remarks?.trim() || null,
      approved_by: userId,
      created_by: userId,
    })
    .select("id")
    .single();
  if (error) throw error;

  await logTaskAudit({
    companyId: input.companyId,
    relatedTable: "finance_payments",
    relatedId: data.id,
    action: "payment_created",
    newValue: `${input.payeeName.trim()} · RM ${input.amount.toFixed(2)}${input.dueDate ? ` · due ${input.dueDate}` : ""}`,
    reason: options.allowDuplicate ? "Saved after a possible-duplicate warning" : undefined,
  });

  revalidatePaymentPaths();
  return { id: data.id };
}

type EditableField = {
  key: keyof PaymentInput;
  column: string;
  label: string;
  sensitive?: boolean;
};

const EDITABLE: EditableField[] = [
  { key: "payeeName", column: "payee_name", label: "Payee" },
  { key: "bankName", column: "bank_name", label: "Bank name", sensitive: true },
  { key: "accountNo", column: "account_no", label: "Bank account no.", sensitive: true },
  { key: "paymentOf", column: "payment_of", label: "In payment of" },
  { key: "periodMonth", column: "period_month", label: "Payment month" },
  { key: "invoiceNumber", column: "invoice_number", label: "Invoice / bill no." },
  { key: "invoiceDate", column: "invoice_date", label: "Invoice / bill date" },
  { key: "dueDate", column: "due_date", label: "Due date" },
  { key: "priority", column: "priority", label: "Priority" },
  { key: "amount", column: "amount", label: "Amount" },
  { key: "paidDate", column: "paid_date", label: "Actual payment date" },
  { key: "paymentReference", column: "payment_reference", label: "Payment reference" },
  { key: "voucherNumber", column: "voucher_number", label: "Voucher no." },
  { key: "remarks", column: "remarks", label: "Remarks" },
];

/** Edit a payment. Every changed field is recorded in the audit trail; bank details are logged masked. */
export async function updatePayment(paymentId: string, input: PaymentInput, options: { allowDuplicate?: boolean } = {}): Promise<{ id: string } | { duplicates: DuplicateHit[] }> {
  const { supabase } = await requireUser();
  validate(input);

  const { data: current } = await supabase.from("finance_payments").select("*").eq("id", paymentId).maybeSingle();
  if (!current) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, current.company_id, current.category);
  if (input.companyId !== current.company_id || input.category !== current.category) throw new Error("The company and category of a payment cannot be changed.");

  // a payment of the same supplier and amount can be a separate invoice: the person may save it anyway
  const duplicates = options.allowDuplicate ? [] : await findDuplicatePayments(input, paymentId);
  if (duplicates.length > 0) return { duplicates };

  const next = {
    payee_name: input.payeeName.trim(),
    bank_name: input.bankName?.trim() || null,
    account_no: input.accountNo?.trim() || null,
    payment_of: input.paymentOf?.trim() || null,
    period_month: input.periodMonth,
    invoice_number: input.invoiceNumber?.trim() || null,
    invoice_date: input.invoiceDate || null,
    due_date: input.dueDate || null,
    priority: input.priority ?? null,
    amount: input.amount,
    voucher_number: input.voucherNumber?.trim() || null,
    remarks: input.remarks?.trim() || null,
    ...(input.documentId ? { document_id: input.documentId } : {}),
    // the actual payment date can be corrected once the payment is paid
    ...(current.status === "paid" && input.paidDate ? { paid_date: input.paidDate } : {}),
    // ... and so can the payment reference (it may be cleared)
    ...(current.status === "paid" && input.paymentReference !== undefined ? { payment_reference: input.paymentReference.trim().slice(0, 200) || null } : {}),
  };

  const changes: string[] = [];
  let bankChanged = false;
  for (const f of EDITABLE) {
    const before = (current as Record<string, unknown>)[f.column];
    const after = (next as Record<string, unknown>)[f.column];
    const norm = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
    if (f.column === "amount" ? Math.abs(Number(before) - Number(after)) < 0.005 : norm(before) === norm(after)) continue;
    if (f.sensitive) {
      bankChanged = true;
      changes.push(`${f.label}: ${f.column === "account_no" ? maskAccount(String(before ?? "")) : norm(before) || "(none)"} → ${f.column === "account_no" ? maskAccount(String(after ?? "")) : norm(after) || "(none)"}`);
    } else {
      changes.push(`${f.label}: ${norm(before) || "(none)"} → ${norm(after) || "(none)"}`);
    }
  }
  if (input.documentId && input.documentId !== current.document_id) changes.push("Supporting document replaced");

  if (changes.length === 0) return { id: paymentId };

  const { error } = await supabase.from("finance_payments").update(next).eq("id", paymentId);
  if (error) throw error;

  await logTaskAudit({ companyId: current.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "payment_edited", newValue: changes.join("; ") });
  if (bankChanged) {
    await logTaskAudit({ companyId: current.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "bank_changed", newValue: `Bank details changed (${maskAccount(next.account_no)})` });
  }

  revalidatePaymentPaths(paymentId);
  return { id: paymentId };
}

/** Pending -> Paid. Needs the actual payment date and a payment reference; the proof is attached when available. */
export async function markPaymentPaid(paymentId: string, input: { paidDate: string; paymentReference: string; proofDocumentId?: string }) {
  const { supabase } = await requireUser();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)) throw new Error("Enter the actual payment date.");
  if (input.paidDate > todayInMalaysia()) throw new Error("The payment date cannot be in the future.");
  if (!input.paymentReference?.trim()) throw new Error("Enter the payment reference.");

  const { data: current } = await supabase.from("finance_payments").select("company_id, category, status, amount, payee_name, paid_details_pending").eq("id", paymentId).maybeSingle();
  if (!current) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, current.company_id, current.category);
  // A payment ticked as completed in the checklist can still get its payment date and reference afterwards.
  if (current.status === "paid" && !current.paid_details_pending) throw new Error("This payment is already marked as paid.");

  const { error } = await supabase
    .from("finance_payments")
    .update({ status: "paid", paid_details_pending: false, paid_date: input.paidDate, payment_reference: input.paymentReference.trim(), ...(input.proofDocumentId ? { proof_document_id: input.proofDocumentId } : {}) })
    .eq("id", paymentId);
  if (error) throw error;

  await logTaskAudit({
    companyId: current.company_id,
    relatedTable: "finance_payments",
    relatedId: paymentId,
    action: "payment_paid",
    previousValue: current.paid_details_pending ? "paid (details pending)" : current.status,
    newValue: `paid ${input.paidDate} · ref ${input.paymentReference.trim()}${input.proofDocumentId ? " · proof attached" : ""}`,
  });
  revalidatePaymentPaths(paymentId);
}

/** Attach the Payment Voucher to the payment it belongs to (the company is fixed by the payment record). */
export async function attachPaymentVoucher(paymentId: string, input: { documentId: string; voucherNumber?: string }) {
  const { supabase } = await requireUser();
  const { data: current } = await supabase.from("finance_payments").select("company_id, category").eq("id", paymentId).maybeSingle();
  if (!current) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, current.company_id, current.category);

  const { error } = await supabase
    .from("finance_payments")
    .update({ voucher_document_id: input.documentId, ...(input.voucherNumber?.trim() ? { voucher_number: input.voucherNumber.trim() } : {}) })
    .eq("id", paymentId);
  if (error) throw error;

  await logTaskAudit({
    companyId: current.company_id,
    relatedTable: "finance_payments",
    relatedId: paymentId,
    action: "voucher_uploaded",
    newValue: input.voucherNumber?.trim() ? `Voucher ${input.voucherNumber.trim()}` : "Payment voucher uploaded",
  });
  revalidatePaymentPaths(paymentId);
}

export type AccountInput = {
  companyId: string;
  category: PaymentCategory;
  name: string;
  provider?: string;
  utilityType?: UtilityType;
  bankName?: string;
  accountNo?: string;
  defaultDueDay?: number;
  notes?: string;
  isActive?: boolean;
};

/** A supplier's name as it is kept: capitals, single spaces. */
const supplierName = (name: string) => name.trim().replace(/\s+/g, " ").toUpperCase();

/** The companies where this user can manage supplier payments (a supplier is kept in each of them). */
async function supplierCompanyIds(supabase: DB): Promise<string[]> {
  const { data: companies } = await supabase.from("companies").select("id");
  const ids: string[] = [];
  for (const c of companies ?? []) {
    try {
      await requireFinanceAdmin(supabase, c.id, "supplier");
      ids.push(c.id);
    } catch {
      // not a Finance / Admin user of this company
    }
  }
  return ids;
}

/**
 * Add or edit a reference account (supplier, rental payee, utility account). Bank changes are audited (masked).
 * A supplier is one supplier for every company: its name is kept in capitals, and adding or editing it does the same in each company
 * the user manages (Kasturi Indah, Signature Solution, O2 Life), adding it where it is missing.
 */
export async function saveAccount(input: AccountInput, accountId?: string): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    if (!input.name?.trim()) throw new Error("Enter the name.");
    await requireFinanceAdmin(supabase, input.companyId, input.category);
    await assertCategoryAllowed(supabase, input.companyId, input.category);

    const fields = {
      category: input.category,
      name: input.category === "supplier" ? supplierName(input.name) : input.name.trim(),
      provider: input.provider?.trim() || null,
      utility_type: input.utilityType ?? null,
      bank_name: input.bankName?.trim() || null,
      account_no: input.accountNo?.trim() || null,
      default_due_day: input.defaultDueDay ?? null,
      notes: input.notes?.trim() || null,
      is_active: input.isActive ?? true,
    };

    // the rows to change: this one account, or for a supplier the same supplier (same name) in every company the user manages
    let before: Database["public"]["Tables"]["payment_accounts"]["Row"] | null = null;
    if (accountId) {
      const { data } = await supabase.from("payment_accounts").select("*").eq("id", accountId).maybeSingle();
      if (!data) throw new Error("Account not found.");
      before = data;
    }
    const companyIds = input.category === "supplier" ? await supplierCompanyIds(supabase) : [input.companyId];
    if (!companyIds.includes(input.companyId)) companyIds.push(input.companyId);
    const matchName = before ? before.name : fields.name;
    const { data: sameRows } =
      input.category === "supplier"
        ? await supabase.from("payment_accounts").select("*").in("company_id", companyIds).eq("category", "supplier")
        : { data: before ? [before] : [] };
    const existing = (sameRows ?? []).filter((r) => (accountId && r.id === accountId) || (input.category === "supplier" && nameKey(r.name) === nameKey(matchName)));

    for (const companyId of companyIds) {
      const row = existing.find((r) => r.company_id === companyId);
      if (row) {
        if (!accountId) continue; // adding a supplier that this company already has: leave it as it is
        const { error } = await supabase.from("payment_accounts").update({ ...fields, company_id: companyId }).eq("id", row.id);
        if (error) {
          if (error.code === "23505") throw new Error("Another supplier already has this name.");
          throw error;
        }
        await logTaskAudit({ companyId, relatedTable: "payment_accounts", relatedId: row.id, action: "account_edited", newValue: fields.name });
        if ((row.bank_name ?? "") !== (fields.bank_name ?? "") || (row.account_no ?? "") !== (fields.account_no ?? "")) {
          await logTaskAudit({
            companyId,
            relatedTable: "payment_accounts",
            relatedId: row.id,
            action: "bank_changed",
            previousValue: `${row.bank_name ?? ""} ${maskAccount(row.account_no)}`.trim(),
            newValue: `${fields.bank_name ?? ""} ${maskAccount(fields.account_no)}`.trim(),
          });
        }
      } else if (input.category === "supplier" || !accountId) {
        const { data, error } = await supabase.from("payment_accounts").insert({ ...fields, company_id: companyId }).select("id").single();
        if (error) {
          if (error.code === "23505") throw new Error("This account already exists in the list.");
          throw error;
        }
        await logTaskAudit({ companyId, relatedTable: "payment_accounts", relatedId: data.id, action: "account_created", newValue: `${fields.name} ${maskAccount(fields.account_no)}` });
      }
    }
    revalidatePath("/finance/payment-accounts");
    return {};
  }, "Could not save.");
}

function revalidatePaymentPaths(paymentId?: string) {
  for (const path of ["/finance/payments", "/finance/supplier-payment", "/finance/rental-payment", "/finance/utilities-payment", "/admin", "/"]) revalidatePath(path);
  if (paymentId) revalidatePath(`/finance/payments/${paymentId}`);
}

/** Checklist step before payment: Not Started (pending) <-> In Progress. Paying still goes through Mark as Paid. */
export async function setPaymentProgress(paymentId: string, progress: "pending" | "in_progress") {
  const { supabase } = await requireUser();
  const { data: current } = await supabase.from("finance_payments").select("company_id, category, status").eq("id", paymentId).maybeSingle();
  if (!current) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, current.company_id, current.category);
  if (current.status === "paid") throw new Error("This payment is already paid.");
  if (current.status === progress) return;

  const { error } = await supabase.from("finance_payments").update({ status: progress }).eq("id", paymentId);
  if (error) throw error;
  await logTaskAudit({ companyId: current.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "payment_progress", previousValue: current.status, newValue: progress });
  revalidatePaymentPaths(paymentId);
  revalidatePath("/finance/payments/checklist");
}

// ---- delete and undo

/** What an Undo needs to put a deleted payment back (the row as it was, with the same id). */
export type PaymentUndo = { label: string; row: Record<string, unknown> };

/**
 * Deletes a payment (Finance / Admin of its company). There is no delete policy for payments, so the permission is checked first and
 * the delete uses the service role. A payment that a supplier payment request points to is kept: that request must go first.
 */
export async function deletePayment(paymentId: string): Promise<ActionResult<{ undo: PaymentUndo }>> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const { data: row } = await supabase.from("finance_payments").select("*").eq("id", paymentId).maybeSingle();
    if (!row) throw new Error("This payment was not found (it may already be deleted).");
    await requireFinanceAdmin(supabase, row.company_id, row.category);
    const { count: linked } = await supabase.from("supplier_payments").select("id", { count: "exact", head: true }).eq("finance_payment_id", paymentId);
    if ((linked ?? 0) > 0) throw new Error("A supplier payment request is linked to this payment, so it cannot be deleted.");
    const { error } = await createAdminClient().from("finance_payments").delete().eq("id", paymentId).eq("company_id", row.company_id);
    if (error) throw new Error("The payment could not be deleted.");
    await recordAudit({ companyId: row.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "deleted", previousValue: `${row.payee_name} · RM ${Number(row.amount).toFixed(2)} · ${row.period_month}` });
    revalidatePaymentPaths(paymentId);
    return { undo: { label: `${row.payee_name} (RM ${Number(row.amount).toFixed(2)})`, row } };
  }, "Could not delete the payment. Please try again.");
}

/** Puts a deleted payment back with the same id (the insert policy keeps this inside the person's companies). */
export async function restorePayment(undo: PaymentUndo): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await requireUser();
    const row = undo.row as Database["public"]["Tables"]["finance_payments"]["Insert"];
    if (!row?.id || !row.company_id) throw new Error("There is nothing to put back.");
    await requireFinanceAdmin(supabase, row.company_id, row.category);
    const { error } = await supabase.from("finance_payments").insert(row);
    if (error) {
      if (error.code === "23505") throw new Error("This payment was already put back.");
      throw error;
    }
    await recordAudit({ companyId: row.company_id, relatedTable: "finance_payments", relatedId: row.id, action: "restored", newValue: undo.label });
    revalidatePaymentPaths(row.id);
    return {};
  }, "Could not undo. Please try again.");
}

// ---- part payments

/**
 * Records a payment that has really been made, in full or in part: amount, actual date, reference, the receipt and a note.
 * A part payment is kept in the supplier payment ledger (so the Priority Centre sees the same balance) and the payment stays
 * unpaid until the part payments cover the whole amount; then it becomes Paid. The first and only payment of the whole amount
 * is the usual Mark as Paid.
 */
export async function recordPayment(
  paymentId: string,
  input: { amount: number; paidDate: string; paymentReference: string; note?: string; proofDocumentId?: string },
): Promise<ActionResult<{ settled: boolean; balance: number }>> {
  return runAction(async () => {
    const { supabase, userId } = await requireUser();
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter the amount paid (more than 0).");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.paidDate)) throw new Error("Enter the actual payment date.");
    if (input.paidDate > todayInMalaysia()) throw new Error("The payment date cannot be in the future.");
    const reference = input.paymentReference?.trim();
    if (!reference) throw new Error("Enter the payment reference.");

    const { data: current } = await supabase.from("finance_payments").select("company_id, category, status, amount, payee_name, paid_details_pending").eq("id", paymentId).maybeSingle();
    if (!current) throw new Error("Payment not found.");
    await requireFinanceAdmin(supabase, current.company_id, current.category);
    // a payment ticked as paid in the checklist (details pending) still needs its amount, date and reference
    if (current.status === "paid" && !current.paid_details_pending) throw new Error("This payment is already marked as paid.");

    const { data: ledger } = await supabase.from("supplier_payments").select("amount, reference_number").eq("finance_payment_id", paymentId).eq("status", "paid");
    const paid = round2((ledger ?? []).reduce((t, l) => t + Number(l.amount), 0));
    const total = Number(current.amount);
    const balance = round2(Math.max(total - paid, 0));
    if (amount > balance + 0.004) throw new Error(`The amount cannot be more than the balance (RM ${balance.toFixed(2)}).`);
    const full = amount >= balance - 0.004;

    // the whole amount in one go, with nothing paid before: the usual Mark as Paid
    if (full && (ledger ?? []).length === 0) {
      await markPaymentPaid(paymentId, { paidDate: input.paidDate, paymentReference: reference, proofDocumentId: input.proofDocumentId });
      return { settled: true, balance: 0 };
    }

    const { data: same } = await supabase.from("supplier_payments").select("id").eq("company_id", current.company_id).eq("status", "paid").ilike("reference_number", reference).eq("amount", amount).eq("payment_date", input.paidDate);
    if ((same ?? []).length > 0) throw new Error("A payment with the same reference, amount and date is already recorded. Check that this is not a duplicate entry.");

    const { error } = await supabase.from("supplier_payments").insert({
      company_id: current.company_id,
      finance_payment_id: paymentId,
      amount,
      status: "paid",
      payment_date: input.paidDate,
      reference_number: reference,
      receipt_document_id: input.proofDocumentId ?? null,
      notes: input.note?.trim().slice(0, 500) || null,
      requested_by: userId,
      confirmed_by: userId,
      confirmed_at: new Date().toISOString(),
    });
    if (error) {
      if (error.code === "23505") throw new Error("This reference is already recorded against this payment (duplicate entry).");
      throw error;
    }

    const left = round2(balance - amount);
    if (!full && current.status === "paid") {
      // it was ticked as paid, but less than the whole amount was paid: it goes back to unpaid with the balance still to pay
      const { error: be } = await supabase.from("finance_payments").update({ status: "pending", paid_details_pending: false, paid_date: null, payment_reference: null }).eq("id", paymentId);
      if (be) throw be;
    }
    if (full) {
      const refs = [...(ledger ?? []).map((l) => l.reference_number).filter((x): x is string => !!x), reference].join(", ");
      const { error: fe } = await supabase
        .from("finance_payments")
        .update({ status: "paid", paid_details_pending: false, paid_date: input.paidDate, payment_reference: refs, ...(input.proofDocumentId ? { proof_document_id: input.proofDocumentId } : {}) })
        .eq("id", paymentId);
      if (fe) throw fe;
    }
    await logTaskAudit({
      companyId: current.company_id,
      relatedTable: "finance_payments",
      relatedId: paymentId,
      action: full ? "payment_paid" : "payment_part_paid",
      previousValue: `balance RM ${balance.toFixed(2)}`,
      newValue: `RM ${amount.toFixed(2)} on ${input.paidDate} · ref ${reference}${full ? " · paid in full" : ` · balance RM ${left.toFixed(2)}`}${input.note?.trim() ? ` · ${input.note.trim().slice(0, 120)}` : ""}`,
    });
    revalidatePaymentPaths(paymentId);
    return { settled: full, balance: left };
  }, "Could not record the payment. Please try again.");
}


/**
 * Opens the payment voucher (a supplier payment) of each supplier that has invoices in the month: the amount is its invoices of the month,
 * less its credit notes, plus its debit notes. A supplier that already has a payment for the month is left alone (never doubled).
 */
export async function generateSupplierPayments(companyId: string, periodMonth: string, supplierId?: string): Promise<ActionResult<{ created: number; skipped: number }>> {
  return runAction(async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(periodMonth)) throw new Error("Select the payment month.");
    const { supabase, userId } = await requireUser();
    await requireFinanceAdmin(supabase, companyId, "supplier");
    const end = nextMonthStart(periodMonth);

    const [{ data: inv }, { data: notes }, { data: existing }, { data: accounts }] = await Promise.all([
      supabase.from("supplier_invoices").select("supplier_id").eq("company_id", companyId).gte("invoice_date", periodMonth).lt("invoice_date", end),
      supabase.from("supplier_notes").select("supplier_id").eq("company_id", companyId).gte("note_date", periodMonth).lt("note_date", end),
      supabase.from("finance_payments").select("payee_name").eq("company_id", companyId).eq("category", "supplier").eq("period_month", periodMonth),
      supabase.from("payment_accounts").select("id, name, bank_name, account_no").eq("company_id", companyId).eq("category", "supplier").eq("is_active", true),
    ]);
    const ids = [...new Set([...(inv ?? []), ...(notes ?? [])].map((r) => r.supplier_id))].filter((id) => !supplierId || id === supplierId);
    if (ids.length === 0) throw new Error("No supplier invoice or note in that month.");
    const { data: suppliers } = await supabase.from("suppliers").select("id, name").in("id", ids);

    const done = new Set((existing ?? []).map((p) => nameKey(p.payee_name)));
    const accountByName = new Map((accounts ?? []).map((a) => [nameKey(a.name), a]));
    const prefix = `PV-${periodMonth.slice(0, 4)}${periodMonth.slice(5, 7)}-`;
    const { data: used } = await supabase.from("finance_payments").select("voucher_number").eq("company_id", companyId).like("voucher_number", `${prefix}%`);
    let counter = (used ?? []).reduce((max, v) => Math.max(max, Number(v.voucher_number?.slice(prefix.length)) || 0), 0);

    let created = 0;
    let skipped = 0;
    // one after another so the running voucher numbers do not clash
    for (const supplier of (suppliers ?? []).sort((a, b) => a.name.localeCompare(b.name))) {
      if (done.has(nameKey(supplier.name))) continue;
      const figures = await buildVoucherLines(supabase, companyId, supplier.id, periodMonth);
      if (figures.net <= 0) {
        skipped += 1;
        continue;
      }
      counter += 1;
      const account = accountByName.get(nameKey(supplier.name));
      const remarks = figures.lines.map((l) => `${l.kind === "invoice" ? "" : l.kind === "credit" ? "CN " : "DN "}${l.ref} ${l.amount.toFixed(2)}`).join("; ").slice(0, 480);
      const { data, error } = await supabase
        .from("finance_payments")
        .insert({
          company_id: companyId,
          category: "supplier",
          account_id: account?.id ?? null,
          payee_name: supplier.name,
          bank_name: account?.bank_name ?? null,
          account_no: account?.account_no ?? null,
          payment_of: `Invoices of ${monthLabel(periodMonth)}`,
          period_month: periodMonth,
          amount: figures.net,
          voucher_number: `${prefix}${String(counter).padStart(3, "0")}`,
          remarks,
          approved_by: userId,
          created_by: userId,
        })
        .select("id")
        .single();
      if (error) throw error;
      await logTaskAudit({ companyId, relatedTable: "finance_payments", relatedId: data.id, action: "payment_created", newValue: `${supplier.name} · RM ${figures.net.toFixed(2)} · payment voucher ${prefix}${String(counter).padStart(3, "0")} (monthly)` });
      created += 1;
    }
    revalidatePaymentPaths();
    return { created, skipped };
  }, "Could not open the payment vouchers. Please try again.");
}

/** Attaches (or replaces) the invoice / agreement / bill, or the payment proof, of a payment. */
export async function attachPaymentDocument(paymentId: string, kind: "invoice" | "proof", documentId: string) {
  const { supabase } = await requireUser();
  const { data: current } = await supabase.from("finance_payments").select("company_id, category").eq("id", paymentId).maybeSingle();
  if (!current) throw new Error("Payment not found.");
  await requireFinanceAdmin(supabase, current.company_id, current.category);
  const { error } = await supabase
    .from("finance_payments")
    .update(kind === "invoice" ? { document_id: documentId } : { proof_document_id: documentId })
    .eq("id", paymentId);
  if (error) throw error;
  await logTaskAudit({
    companyId: current.company_id,
    relatedTable: "finance_payments",
    relatedId: paymentId,
    action: kind === "invoice" ? "invoice_uploaded" : "proof_uploaded",
    newValue: kind === "invoice" ? "Invoice / agreement uploaded" : "Payment proof uploaded",
  });
  revalidatePaymentPaths(paymentId);
}
