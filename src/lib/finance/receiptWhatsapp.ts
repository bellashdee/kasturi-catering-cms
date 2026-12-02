"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { runAction, type ActionResult } from "@/lib/actionResult";
import { logTaskAudit } from "@/lib/taskProofs/actions";
import { nameKey } from "@/lib/finance/supplierMonth";
import { whatsappNumber } from "@/lib/procurement/whatsapp";

/** How long the receipt link in the WhatsApp message keeps working for the supplier. */
const LINK_DAYS = 14;

const money = (n: number) => `RM${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = (iso: string | null | undefined) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "-");

/**
 * The purchaser (Mr. Adlan) sends the payment receipt of a paid supplier payment to the supplier's PIC on WhatsApp.
 * Returns the WhatsApp link with the message typed in (the amount, the date, the reference and a link to the receipt);
 * nothing is sent until he presses Send in WhatsApp. The payment is marked "receipt sent" with who and when.
 */
export async function prepareReceiptWhatsapp(paymentId: string): Promise<ActionResult<{ link: string }>> {
  return runAction(async () => {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Not signed in.");

    const { data: payment } = await supabase.from("finance_payments").select("*, companies(name, legal_name)").eq("id", paymentId).maybeSingle();
    if (!payment) throw new Error("Payment not found.");
    if (payment.category !== "supplier") throw new Error("Receipts are sent to suppliers only.");
    const { data: allowed } = await supabase.rpc("user_can_manage_payments", { target_company_id: payment.company_id, target_category: "supplier" });
    if (allowed !== true) throw new Error("Only the purchaser and Finance can send the receipt to the supplier.");

    const { data: parts } = await supabase
      .from("supplier_payments")
      .select("amount, payment_date, reference_number, receipt_document_id")
      .eq("finance_payment_id", paymentId)
      .eq("status", "paid")
      .order("payment_date", { ascending: false });
    const latestPart = (parts ?? [])[0];
    if (payment.status !== "paid" && !latestPart) throw new Error("This supplier has not been paid yet.");

    // the receipt: the payment proof, else the receipt of the latest payment made on it
    const receiptId = payment.proof_document_id ?? (parts ?? []).find((p) => p.receipt_document_id)?.receipt_document_id ?? null;
    if (!receiptId) throw new Error("There is no payment receipt on this payment yet. Upload the receipt (payment proof) first.");

    const { data: suppliers } = await supabase.from("suppliers").select("name, contact_person, phone, pic_name, pic_whatsapp").eq("company_id", payment.company_id);
    const supplier = (suppliers ?? []).find((s) => nameKey(s.name) === nameKey(payment.payee_name));
    if (!supplier) throw new Error(`"${payment.payee_name}" is not in the supplier list of this company, so there is no PIC number.`);
    const number = whatsappNumber(supplier.pic_whatsapp);
    if (!number) throw new Error(`No WhatsApp number for the PIC of ${supplier.name} yet. Add it in Supplier & Procurement → ${supplier.name} → Edit.`);

    // a link the supplier can open without logging in, for a limited time
    const admin = createAdminClient();
    const { data: doc } = await admin.from("documents").select("storage_path, original_filename").eq("id", receiptId).maybeSingle();
    if (!doc) throw new Error("The receipt file was not found.");
    const { data: signed, error: urlError } = await admin.storage.from("documents").createSignedUrl(doc.storage_path, LINK_DAYS * 24 * 3600);
    if (urlError || !signed) throw new Error("Could not make a link to the receipt.");

    const company = payment.companies?.legal_name || payment.companies?.name || "";
    // signed with the sender's name and number (Mr. Adlan sends from his own WhatsApp)
    const [{ data: me }, { data: myRecord }] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
      admin.from("employees").select("full_name, phone, position").eq("user_id", user.id).eq("status", "active").order("created_at").limit(1).maybeSingle(),
    ]);
    const senderName = (myRecord?.full_name || me?.full_name || "").trim().replace(/\s+/g, " ");
    const sender = senderName ? `— ${senderName}${myRecord?.position ? `, ${myRecord.position}` : ""}${myRecord?.phone ? ` (${myRecord.phone})` : ""}, ${company}` : "";
    const amountPaid = payment.status === "paid" ? Number(payment.amount) : Number(latestPart?.amount ?? 0);
    const paidOn = payment.status === "paid" ? payment.paid_date : latestPart?.payment_date;
    const reference = payment.status === "paid" ? payment.payment_reference : latestPart?.reference_number;
    const greeting = supplier.pic_name?.trim() || supplier.contact_person?.trim() || "";
    const lines = [
      `Salam${greeting ? ` ${greeting}` : ""},`,
      "",
      `Bayaran daripada ${company} kepada ${supplier.name} telah dibuat.`,
      `Jumlah: ${money(amountPaid)}${payment.status !== "paid" ? " (bayaran sebahagian)" : ""}`,
      `Tarikh bayaran: ${dmy(paidOn)}`,
      ...(reference ? [`No. rujukan: ${reference}`] : []),
      ...(payment.voucher_number ? [`No. PV: ${payment.voucher_number}`] : []),
      ...(payment.invoice_number ? [`Invois: ${payment.invoice_number}`] : payment.payment_of ? [`Untuk: ${payment.payment_of}`] : []),
      "",
      `Resit bayaran (pautan sah ${LINK_DAYS} hari):`,
      signed.signedUrl,
      "",
      "Terima kasih.",
      ...(sender ? [sender] : []),
    ];

    const { error: markError } = await supabase.from("finance_payments").update({ receipt_sent_at: new Date().toISOString(), receipt_sent_by: user.id }).eq("id", paymentId);
    if (markError) throw markError;
    await logTaskAudit({ companyId: payment.company_id, relatedTable: "finance_payments", relatedId: paymentId, action: "receipt_sent", newValue: `Receipt sent on WhatsApp to ${supplier.pic_name || supplier.name} (${number})` });
    revalidatePath("/finance/supplier-payment");
    revalidatePath(`/finance/payments/${paymentId}`);

    return { link: `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}` };
  }, "Could not prepare the WhatsApp message.");
}
