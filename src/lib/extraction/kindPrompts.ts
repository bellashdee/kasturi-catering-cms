import { SUPPLIER_SOA_PROMPT } from "./soaPrompt";
// The per-module field schemas the extractor is asked to fill. Each module keeps reading the same flat JSON it always did.
export const KIND_PROMPTS: Record<string, string> = {
  supplier_soa: SUPPLIER_SOA_PROMPT,
  employee_certificate: `You are reading a staff document: a food handling certificate, typhoid certificate, work permit, training certificate, medical certificate (MC), confirmation letter, or letter of appointment/offer (LOA). Extract the following fields from the image/document and respond with ONLY a JSON object, no other text:
{
  "cert_type": one of "food_handling" | "typhoid" | "work_permit" | "training" | "medical_certificate" | "confirmation_letter" | "loa" | "other",
  "cert_name": the document's title as printed,
  "cert_number": the certificate/reference number if visible, else null,
  "issued_date": ISO date (YYYY-MM-DD) if visible (for an MC use its first day of leave), else null,
  "expiry_date": ISO date (YYYY-MM-DD) if visible (for an MC use its last day of leave; confirmation letters and LOAs have none), else null,
  "holder_name": the person's name as printed, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  company_document: `You are reading a company licence or agreement: an MBJB (Majlis Bandaraya Johor Bahru) business licence, a Halal certificate/licence, a tenancy agreement, or a similar document. Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "doc_type": one of "mbjb_licence" | "halal_licence" | "tenancy_agreement" | "mof_registration" | "ssm_document" | "food_premises_registration" | "other",
  "title": the document's title or the premises/business it covers, as printed,
  "reference_number": the licence/certificate/agreement number if visible, else null,
  "issued_date": ISO date (YYYY-MM-DD) the licence starts or the agreement is dated, if visible, else null,
  "expiry_date": ISO date (YYYY-MM-DD) the licence expires or the tenancy ends, if visible, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  marketing_expense: `You are reading a receipt or invoice for a marketing expense (ad spend, printing, event cost, influencer payment, etc). Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "category": one of "advertising" | "print" | "event" | "influencer" | "content_production" | "other",
  "description": a short description of what this expense was for (e.g. vendor name + item),
  "amount": the total amount as a plain number (no currency symbol), else null,
  "expense_date": ISO date (YYYY-MM-DD) if visible, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  campaign_performance: `You are reading a screenshot of social media or ad platform analytics (e.g. Instagram Insights, Facebook Ads Manager, Google Ads). Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "report_date": ISO date (YYYY-MM-DD) the data is for, if visible, else null,
  "impressions": total impressions/reach as a plain integer, else null,
  "clicks": total clicks/link clicks as a plain integer, else null,
  "leads_generated": total leads/enquiries as a plain integer, else null,
  "conversions": total conversions/results as a plain integer, else null,
  "spend": amount spent as a plain number (no currency symbol), else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  stock_count: `You are reading a photo or screenshot of a kitchen stock count (a shelf, a stock sheet, or a handwritten count list). Extract every ingredient and its counted quantity and respond with ONLY a JSON object, no other text:
{
  "items": [
    { "ingredient_name": "as written or best guess", "quantity": a plain number, "unit": "kg" | "g" | "l" | "ml" | "pcs" | "pack" | "other" | null }
  ]
}
List every distinct item you can identify. If a quantity is not legible, omit that item rather than guessing.`,
  event_list: `You are reading a list of confirmed catering events (an event list / event schedule table, exported from Excel or Word, scanned, or photographed). Every row of the table is one event. Copy EVERY row, in the order printed, across every page, and respond with ONLY a JSON object, no other text:
{
  "items": [
    {
      "event_id": the event ID / reference as printed, else null,
      "customer": the customer or company name as printed, else null,
      "event_name": the event name as printed, else null,
      "event_date": the event date converted to ISO (YYYY-MM-DD); if the year is not printed use the year in the document's title, else null,
      "start_time": start time as 24-hour HH:MM, else null,
      "end_time": end time as 24-hour HH:MM, else null,
      "venue": the venue / location as printed, else null,
      "event_address": the event address as printed, else null,
      "pax": the number of pax as a plain number, else null,
      "meal_type": the meal type(s) as printed (e.g. "Breakfast, Lunch"), else null,
      "service_type": the service type as printed (buffet, packed meal, ...), else null,
      "confirmed_menu": the confirmed menu as printed, else null,
      "sales_agent": the sales agent as printed, else null,
      "autocount_quotation_no": the AutoCount quotation number as printed, else null,
      "autocount_invoice_no": the AutoCount invoice number as printed, else null,
      "event_status": the event status as printed, else null,
      "event_type": the event type as printed, else null,
      "remarks": remarks as printed, else null,
      "revenue": the revenue / amount as a plain number (no RM, no commas), else null,
      "com": the company code column (K / SSC) as printed, else null
    }
  ]
}
Skip header rows, page headers/footers and total rows. Never invent an event or a value: a cell that is empty stays null. If a row is partly unreadable, still include it with the readable values and name it in "issues".`,
  autocount_order: `You are reading a catering quotation or invoice printed from AutoCount (it may be a PDF, a scan, a photo, a screenshot, an Excel or a Word file). It will be used to prepare an Event Order and a Delivery Order, so copy only what is printed. Respond with ONLY a JSON object, no other text:
{
  "document_kind": "quotation" | "invoice" | "other" (what the document is titled / is),
  "company_name": the company that ISSUED the document (the letterhead company), as printed, else null,
  "customer_name": the customer the document is addressed to (Bill To / Customer / To), as printed, else null,
  "customer_address": the customer's address exactly as printed (keep line breaks as \n), else null,
  "customer_contact": the customer's phone / mobile number as printed, else null,
  "customer_email": the customer's email address as printed, else null,
  "terms": the payment terms as printed (e.g. "C.O.D.", "30 Days"), else null,
  "sales_person": the salesperson / agent / sales executive printed on the document, else null,
  "contact_person": the person to contact (Attn / Contact / PIC) as printed, else null,
  "document_number": the quotation or invoice number as printed (e.g. "QT-KI2612/003", "INV-KI2612/005"), else null,
  "document_date": the document date converted to ISO (YYYY-MM-DD), else null,
  "event_name": the event name / title only if the document states one (also a description line such as "Event: ..."), else null,
  "event_date": the event / serving / delivery date converted to ISO (YYYY-MM-DD) ONLY if the document states a date for the event (NOT the document date, NOT the due date), else null,
  "event_time": the event or serving time as printed (e.g. "7:30 PM"), else null,
  "delivery_time": the delivery / arrival time as printed, else null,
  "venue": the event venue / delivery address as printed, else null,
  "total_pax": the number of pax / guests ONLY if it is printed with a word such as "pax", "orang", "guests", "persons" (e.g. "100 pax"); copy the number as a string. If the document only has quantities without saying they are pax, use null,
  "remarks": the document's remarks / notes / terms about the order as printed (not the bank details or payment terms boilerplate), else null,
  "special_instructions": special instructions for the kitchen or service if printed, else null,
  "setup_requirements": setup requirements (tables, tentage, equipment, ...) if printed, else null,
  "items": [
    { "description": the item / menu description EXACTLY as printed, including its sub-lines (keep line breaks as \n), "quantity": the quantity exactly as printed (a string or number), "unit": the unit of measure as printed (e.g. "pax", "set", "pkt") else null, "unit_price": the unit price exactly as printed else null, "line_total": the amount printed for that line else null }
  ],
  "subtotal": the subtotal as printed, else null,
  "discount": the total discount as printed, else null,
  "tax_amount": the tax / SST amount as printed, else null,
  "total_amount": the grand total as printed, else null
}
Never invent, infer or calculate anything: a field that is not printed on the document is null (the user fills it in later). Do not work out a pax from a quantity, an event date from the document date, or a venue from the customer's address. Copy every line item in the order printed; never merge, skip or reword lines, and never change a price, tax, discount or total.`,
  customer_event_invoice: `You are reading an invoice or order sheet issued to a customer for a catering event. Stock will be deducted for what was supplied, so list every line item (a food item, dish, ingredient or supply, whatever is written) with its quantity. Respond with ONLY a JSON object, no other text:
{
  "customer_name": the customer's name as printed, else null,
  "event_name": the event name or description if shown, else null,
  "invoice_number": the invoice number as printed, else null,
  "invoice_date": ISO date (YYYY-MM-DD) if visible, else null,
  "items": [
    { "ingredient_name": "the item exactly as written", "quantity": a plain number, "unit": "kg" | "g" | "l" | "ml" | "pcs" | "pack" | "other" | null }
  ]
}
List every distinct line item. If a quantity is not legible, omit that item rather than guessing.`,
  purchase_receipt: `You are reading a supplier invoice, delivery order or purchase receipt for kitchen ingredients. Extract every line item and respond with ONLY a JSON object, no other text:
{
  "supplier_name": the supplier's name as printed, else null,
  "invoice_number": the invoice or delivery order number as printed, else null,
  "receipt_date": ISO date (YYYY-MM-DD) if visible, else null,
  "items": [
    { "ingredient_name": "as written on the receipt", "quantity": a plain number, "unit": "kg" | "g" | "l" | "ml" | "pcs" | "pack" | "other" | null, "unit_price": a plain number if visible, else null }
  ]
}
List every distinct line item. If a quantity or price is not legible, omit that field rather than guessing.`,
  driver_expense_receipt: `You are reading a receipt for a vehicle/delivery running cost (fuel, toll, parking, or another vehicle-related expense). Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "category": one of "fuel" | "lalamove" | "parking" | "toll" | "other" (use "lalamove" for a Lalamove delivery receipt),
  "description": a short description of what this expense was for (e.g. vendor/station name),
  "amount": the total amount as a plain number (no currency symbol), else null,
  "expense_date": ISO date (YYYY-MM-DD) if visible, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  vehicle_service_receipt: `You are reading a vehicle workshop invoice or service record. Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "service_date": ISO date (YYYY-MM-DD) the service was done, if visible, else null,
  "next_service_date": ISO date (YYYY-MM-DD) of the next recommended service, if visible, else null,
  "cost": the total cost as a plain number (no currency symbol), else null,
  "notes": a short description of the work done, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  supplier_invoice: `You are reading a supplier invoice or bill. Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "supplier_name": the supplier/vendor's name as printed, else null,
  "invoice_number": the invoice number as printed, else null,
  "invoice_date": ISO date (YYYY-MM-DD) if visible, else null,
  "due_date": ISO date (YYYY-MM-DD) if visible, else null,
  "amount": the total amount payable as a plain number (no currency symbol), else null,
  "items": [
    { "item_code": the item / product code printed on the line, else null, "item_name": the description EXACTLY as printed (same spelling, capitals, abbreviations, sizes and brackets: never correct, translate, shorten or reword it), "uom": the unit of measure exactly as printed (e.g. "KG", "PKT", "CTN"), else null, "quantity": the quantity exactly as printed (keep every decimal), "unit_price": the unit price exactly as printed (keep every decimal), else null, "discount": the discount printed for that line, else null, "line_total": the amount printed for that line, else null }
  ]
}
This invoice is saved into the accounts exactly as printed, so copy it line by line, in the order printed: every line, one entry per printed line (never merge, split, skip, sort or rename lines), and never round, convert or recalculate a figure. If a field is not legible or you are not confident, use null for it rather than guessing.`,
  company_expense: `You are reading a receipt or invoice for a general company expense (utilities, rent, office supplies, insurance, etc). Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "category": a short category name as best guess (e.g. "Utilities", "Rent & Facilities", "Supplies & Equipment", "Other"),
  "description": a short description of what this expense was for (e.g. vendor name + item),
  "invoice_number": the invoice, bill or receipt number exactly as printed, else null,
  "amount": the total amount as a plain number (no currency symbol), else null,
  "expense_date": ISO date (YYYY-MM-DD) if visible, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
  finance_payment: `You are reading a document for a payment this company has to make: a supplier invoice or statement, a rental invoice or tenancy payment note, a utility bill (TNB electricity, SAJ water, Indah Water) or a payment voucher. Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "payee_name": the supplier, landlord / payee or utility provider being paid, as printed, else null,
  "bank_name": the payee's bank name if printed (e.g. "Maybank", "CIMB"), else null,
  "bank_account_no": the payee's bank account number exactly as printed, else null,
  "utility_provider": "TNB", "SAJ" or "Indah Water" if the document is clearly from one of them, else null,
  "location": the premises / location / account name the bill is for if printed, else null,
  "utility_account_no": the utility account number exactly as printed on a utility bill, else null,
  "invoice_number": the invoice, bill or statement number as printed, else null,
  "invoice_date": ISO date (YYYY-MM-DD) of the invoice / bill, else null,
  "due_date": ISO date (YYYY-MM-DD) the payment is due, else null,
  "amount": the total amount to pay as a plain number (no currency symbol or commas), else null,
  "billing_month": the month the invoice / bill / payment is for as YYYY-MM, else null,
  "payment_of": the wording after "in payment of" on a voucher (e.g. "A/C AUGUST 2026"), else null,
  "voucher_number": the payment voucher number if this is a voucher, else null,
  "payment_reference": a payment / transfer reference number if shown, else null,
  "payment_date": ISO date (YYYY-MM-DD) the payment was actually made, if shown, else null,
  "company_name": which company the document is addressed to or paid by (e.g. "Signature Solution", "Kasturi Indah", "O2 Life"), else null
}
Never invent or guess any amount, name or number. If a field is not visible or you are not confident, use null for it.`,
  customer_invoice: `You are reading an invoice this company issued to one of its own customers. Extract the following fields and respond with ONLY a JSON object, no other text:
{
  "invoice_number": the invoice number as printed, else null,
  "invoice_date": ISO date (YYYY-MM-DD) if visible, else null,
  "due_date": ISO date (YYYY-MM-DD) if visible, else null,
  "description": a short description of what the invoice is for, else null,
  "amount": the subtotal amount before tax as a plain number (no currency symbol); if the invoice shows no tax at all, use its printed total; else null,
  "tax_amount": the tax/SST amount as a plain number if shown separately, else null
}
If a field is not visible or you are not confident, use null for it rather than guessing.`,
};
