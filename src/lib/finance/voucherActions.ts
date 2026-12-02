"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { logTaskAudit } from "@/lib/taskProofs/actions";
import { buildVoucherLines } from "@/lib/procurement/vouchers";
import { nameKey } from "@/lib/finance/supplierMonth";
import { UTILITY_TYPE_LABEL, type UtilityType } from "@/lib/finance/payments";
import type { PrintDocument } from "@/lib/documents/printDocument";

/**
 * Issue the Payment Voucher (PV) of a rental, supplier or utilities payment.
 * The PV date is chosen by the payer (Madam Penny Chan), never filled in by the system. The first time, the payment gets the next
 * PV number of its company for the month of that date (PV-YYYYMM-001, 002 ...); after that the same number is printed again
 * (the date can still be corrected). The voucher is returned ready to print (A4, like an accounting-system print).
 */
export async function issuePaymentVoucher(paymentId: string, voucherDate?: string): Promise<ActionResult<{ document: PrintDocument; number: string; newlyIssued: boolean }>> {
  return runAction(async () => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not signed in.");

    const { data: payment, error } = await supabase.from("finance_payments").select("*, companies(name, legal_name, registration_no)").eq("id", paymentId).maybeSingle();
    if (error || !payment) throw new Error("Payment not found.");

    const manage = await supabase.rpc("user_can_manage_payments", { target_company_id: payment.company_id, target_category: payment.category });
    const allowed = manage.error ? (await supabase.rpc("user_is_company_admin", { target_company_id: payment.company_id })).data : manage.data;
    if (allowed !== true) throw new Error("Only Finance / Admin users of this company can issue payment vouchers.");
    if (!(Number(payment.amount) > 0)) throw new Error("Enter the amount of this payment first.");

    // the PV date: the one chosen now, else the one chosen before
    const chosen = voucherDate?.trim() ?? "";
    if (chosen && !/^\d{4}-\d{2}-\d{2}$/.test(chosen)) throw new Error("Choose a valid payment voucher date.");
    const pvDate = chosen || payment.voucher_date || "";
    if (!pvDate) throw new Error("Choose the payment voucher date first.");
    if (chosen && chosen !== payment.voucher_date) {
      const { error: dateError } = await supabase.from("finance_payments").update({ voucher_date: chosen }).eq("id", paymentId);
      if (dateError) throw dateError;
    }

    // the PV number: kept once given; otherwise the next number of the company for this month
    let number = payment.voucher_number?.trim() || "";
    let newlyIssued = false;
    if (!number) {
      const prefix = `PV-${pvDate.slice(0, 7).replace("-", "")}-`;
      for (let attempt = 0; attempt < 5 && !number; attempt++) {
        const { data: used } = await supabase.from("finance_payments").select("voucher_number").eq("company_id", payment.company_id).like("voucher_number", `${prefix}%`);
        const last = Math.max(0, ...(used ?? []).map((r) => Number((r.voucher_number ?? "").slice(prefix.length)) || 0));
        const candidate = `${prefix}${String(last + 1 + attempt).padStart(3, "0")}`;
        // only a payment that has no number yet gets one (two people pressing at the same time do not both number it)
        const { data: updated, error: upError } = await supabase.from("finance_payments").update({ voucher_number: candidate }).eq("id", paymentId).is("voucher_number", null).select("voucher_number");
        if (upError) throw upError;
        if (updated && updated.length > 0) {
          number = candidate;
          newlyIssued = true;
        } else {
          const { data: again } = await supabase.from("finance_payments").select("voucher_number").eq("id", paymentId).maybeSingle();
          if (again?.voucher_number) number = again.voucher_number;
        }
      }
      if (!number) throw new Error("Could not give this payment a voucher number. Please try again.");
      if (newlyIssued) {
        await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "voucher_issued", newValue: `Payment voucher ${number} issued, dated ${pvDate}` });
      }
    }

    const month = new Date(`${payment.period_month}T12:00:00+08:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
    const amount = Number(payment.amount);
    const company = { name: payment.companies?.legal_name || payment.companies?.name || "", registrationNo: payment.companies?.registration_no };
    const paidNote = payment.status === "paid" && payment.paid_date ? `Paid ${payment.paid_date}${payment.payment_reference ? ` ref ${payment.payment_reference}` : ""}` : null;
    const bankNote = payment.bank_name || payment.account_no ? `Bank: ${[payment.bank_name, payment.account_no].filter(Boolean).join(" ")}` : null;

    let document: PrintDocument;
    if (payment.category === "supplier") {
      // the supplier's invoices of the month, less credit notes, plus debit notes, when they still add up to the amount
      const { data: supplierRows } = await supabase.from("suppliers").select("id, name, billing_address, phone, registration_no, payment_terms").eq("company_id", payment.company_id);
      const supplier = (supplierRows ?? []).find((x) => nameKey(x.name) === nameKey(payment.payee_name));
      const figures = supplier ? await buildVoucherLines(supabase, payment.company_id, supplier.id, payment.period_month) : null;
      const matches = !!figures && figures.lines.length > 0 && Math.abs(figures.net - amount) < 0.005;
      document = {
        type: "PAYMENT VOUCHER",
        number,
        date: pvDate,
        dueDate: payment.due_date,
        terms: supplier?.payment_terms,
        company,
        party: { label: "PAY TO (SUPPLIER)", name: payment.payee_name, address: supplier?.billing_address, phone: supplier?.phone, registrationNo: supplier?.registration_no },
        remarks: [payment.payment_of, bankNote, paidNote].filter(Boolean).join(". "),
        lines: matches && figures
          ? figures.lines.map((l) => ({ code: l.date.split("-").reverse().join("/"), description: l.description, quantity: 1, unitPrice: l.amount, amount: l.amount }))
          : [{ description: payment.payment_of || (payment.invoice_number ? `Invoice ${payment.invoice_number}` : `Supplier payment ${month}`), quantity: 1, unitPrice: amount, amount }],
      };
    } else if (payment.category === "rental") {
      document = {
        type: "PAYMENT VOUCHER",
        number,
        date: pvDate,
        dueDate: payment.due_date,
        company,
        party: { label: "PAY TO (LANDLORD / PAYEE)", name: payment.payee_name },
        remarks: [bankNote, payment.remarks, paidNote].filter(Boolean).join(". "),
        lines: [{ code: payment.invoice_number ?? "", description: `Rental for ${month}${payment.payment_of ? ` - ${payment.payment_of}` : ""}`, quantity: 1, unitPrice: amount, amount }],
      };
    } else {
      const type = payment.utility_type ? UTILITY_TYPE_LABEL[payment.utility_type as UtilityType] : "Utility";
      document = {
        type: "PAYMENT VOUCHER",
        number,
        date: pvDate,
        dueDate: payment.due_date,
        company,
        party: { label: "PAY TO (UTILITY PROVIDER)", name: payment.utility_provider || payment.payee_name },
        remarks: [payment.account_no ? `Account No: ${payment.account_no}` : null, payment.remarks, paidNote].filter(Boolean).join(". "),
        lines: [{ code: payment.invoice_number ?? "", description: `${type} bill for ${month} - ${payment.utility_location || payment.payee_name}`, quantity: 1, unitPrice: amount, amount }],
      };
    }

    if (newlyIssued || chosen) {
      revalidatePath(`/finance/payments/${paymentId}`);
      revalidatePath("/finance/supplier-payment");
      revalidatePath("/finance/rental-payment");
      revalidatePath("/finance/utilities-payment");
    }
    return { document, number, newlyIssued };
  }, "Could not issue the payment voucher.");
}
