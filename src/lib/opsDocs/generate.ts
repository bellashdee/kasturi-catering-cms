import type { Change, DoData, EoData, Line, OrderData, DocKind, SourceData, SourceItem } from "./types";

const s = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());

/** A document number compared without spaces and case ("inv-ki2611/005 " = "INV-KI2611/005"). */
export function normalizeDocNumber(v: string | null | undefined): string | null {
  const n = s(v).replace(/\s+/g, "").toUpperCase();
  return n ? n : null;
}

export function emptySource(): SourceData {
  return {
    companyName: "", customerName: "", customerAddress: "", customerContact: "", customerEmail: "", salesPerson: "", terms: "", contactPerson: "", docNumber: "", docDate: "",
    eventName: "", eventDate: "", eventTime: "", deliveryTime: "", venue: "", totalPax: "", remarks: "", specialInstructions: "",
    setupRequirements: "", items: [], subtotal: "", discount: "", tax: "", total: "",
  };
}

/** Reads the flat JSON the AI reader returns (a missing / null field stays empty: nothing is invented or guessed). */
export function sourceFromExtracted(x: Record<string, unknown>): SourceData {
  const items: SourceItem[] = Array.isArray(x.items)
    ? (x.items as Record<string, unknown>[])
        .filter((it) => it && typeof it === "object")
        .map((it) => ({
          description: s(it.description),
          quantity: s(it.quantity),
          unit: s(it.unit),
          unitPrice: s(it.unit_price),
          amount: s(it.line_total ?? it.amount),
        }))
        .filter((it) => it.description || it.quantity || it.amount)
    : [];
  return {
    ...emptySource(),
    companyName: s(x.company_name),
    customerName: s(x.customer_name),
    customerAddress: s(x.customer_address),
    customerContact: s(x.customer_contact),
    customerEmail: s(x.customer_email),
    salesPerson: s(x.sales_person),
    terms: s(x.terms),
    contactPerson: s(x.contact_person),
    docNumber: s(x.document_number),
    docDate: s(x.document_date),
    eventName: s(x.event_name),
    eventDate: s(x.event_date),
    eventTime: s(x.event_time),
    deliveryTime: s(x.delivery_time),
    venue: s(x.venue),
    totalPax: s(x.total_pax),
    remarks: s(x.remarks),
    specialInstructions: s(x.special_instructions),
    setupRequirements: s(x.setup_requirements),
    items,
    subtotal: s(x.subtotal),
    discount: s(x.discount),
    tax: s(x.tax_amount),
    total: s(x.total_amount),
  };
}

/** The source fields a person must be told are missing (never filled in for them). */
export function sourceMissing(d: SourceData): string[] {
  const out: string[] = [];
  if (!d.customerName) out.push("Customer Name");
  if (!d.docNumber) out.push("Quotation / Invoice Number");
  if (!d.eventName) out.push("Event Name");
  if (!d.eventDate) out.push("Event Date");
  if (!d.eventTime && !d.deliveryTime) out.push("Event Time / Delivery Time");
  if (!d.venue) out.push("Event Venue");
  if (!d.totalPax) out.push("Total Pax");
  if (d.items.length === 0) out.push("Menu / Food Description");
  return out;
}

const toLine = (it: SourceItem): Line => ({ description: it.description, quantity: it.quantity, unit: it.unit, remarks: "" });

/** The Event Order takes everything from the AutoCount document; prices, tax and totals are never copied into it. */
export function eoFromSource(src: SourceData, refKind: string): EoData {
  return {
    refKind,
    refNumber: src.docNumber,
    customerName: src.customerName,
    customerAddress: src.customerAddress,
    eventName: src.eventName,
    eventDate: src.eventDate,
    eventTime: src.eventTime,
    deliveryTime: src.deliveryTime,
    venue: src.venue,
    contactPerson: src.contactPerson,
    contactPhone: src.customerContact,
    totalPax: src.totalPax,
    menu: src.items.map(toLine),
    specialInstructions: src.specialInstructions || src.remarks,
    setupRequirements: src.setupRequirements,
    additionalRemarks: "",
    terms: src.terms,
    email: src.customerEmail,
    servingType: "",
    salesPerson: src.salesPerson,
    bookedBy: src.contactPerson,
    foodReadyTime: "",
    mealHeading: "",
    cateringNotes: "",
    // the company's own standing kitchen lines (the same two lines as on the sample Event Order); they can be changed on every Event Order
    kitchenNotes: "- Follow Timing Out Delivery\n- Ensure All Food Is Enough",
  };
}

/** An Event Order saved before the new format: the missing fields are filled with empty text so the forms always have something to show. */
export function withEoDefaults(d: EoData): EoData {
  return {
    ...d,
    email: d.email ?? "", servingType: d.servingType ?? "", salesPerson: d.salesPerson ?? "", bookedBy: d.bookedBy ?? "",
    foodReadyTime: d.foodReadyTime ?? "", mealHeading: d.mealHeading ?? "", cateringNotes: d.cateringNotes ?? "", kitchenNotes: d.kitchenNotes ?? "",
  };
}

/** The Delivery Order takes its information from the Event Order. */
export function doFromEo(eo: EoData, eoNumber: string): DoData {
  return {
    refEoNumber: eoNumber,
    refKind: eo.refKind,
    refNumber: eo.refNumber,
    customerName: eo.customerName,
    deliveryDate: eo.eventDate,
    deliveryTime: eo.deliveryTime || eo.eventTime,
    deliveryAddress: eo.venue,
    contactPerson: eo.contactPerson,
    contactPhone: eo.contactPhone,
    items: eo.menu.map((l) => ({ ...l, remarks: "" })),
    remarks: "",
    deliveredBy: "",
    receivedBy: "",
    customerAddress: eo.customerAddress,
    terms: eo.terms ?? "",
    setUpTime: "",
    eventTime: eo.eventTime,
    eventDate: eo.eventDate,
  };
}

/** A Delivery Order saved before the AutoCount-style format: the missing fields are filled with empty text. */
export function withDoDefaults(d: DoData): DoData {
  return { ...d, customerAddress: d.customerAddress ?? "", terms: d.terms ?? "", setUpTime: d.setUpTime ?? "", eventTime: d.eventTime ?? "", eventDate: d.eventDate ?? "" };
}

/** An approved change to the EO carried into its DO: only what the EO decides is replaced; the DO's own remarks / names stay. */
export function syncDoWithEo(current: DoData, eo: EoData, eoNumber: string): DoData {
  const fresh = doFromEo(eo, eoNumber);
  const items = fresh.items.map((l, i) => ({ ...l, remarks: current.items[i] && current.items[i].description === l.description ? current.items[i].remarks : "" }));
  return { ...current, ...fresh, items, remarks: current.remarks, deliveredBy: current.deliveredBy, receivedBy: current.receivedBy, setUpTime: current.setUpTime ?? "", terms: fresh.terms || current.terms || "" };
}

/** What still has to be filled in before the document may be approved. */
export function orderMissing(kind: DocKind, d: OrderData): string[] {
  const out: string[] = [];
  if (kind === "eo") {
    const e = d as EoData;
    if (!e.customerName) out.push("Customer Name");
    if (!e.eventName) out.push("Event Name");
    if (!e.eventDate) out.push("Event Date");
    if (!e.eventTime && !e.deliveryTime) out.push("Event Time / Delivery Time");
    if (!e.venue) out.push("Venue");
    if (!e.totalPax) out.push("Total Pax");
    if (!e.contactPerson && !e.contactPhone) out.push("Contact Person");
    if (e.menu.length === 0 || e.menu.every((l) => !l.description)) out.push("Menu Listing");
  } else {
    const x = d as DoData;
    if (!x.customerName) out.push("Customer Name");
    if (!x.deliveryDate) out.push("Delivery Date");
    if (!x.deliveryTime) out.push("Delivery Time");
    if (!x.deliveryAddress) out.push("Delivery Address / Venue");
    if (!x.contactPerson && !x.contactPhone) out.push("Contact Person");
    if (x.items.length === 0 || x.items.every((l) => !l.description)) out.push("Menu / Item Description");
  }
  return out;
}

const FIELD_LABEL: Record<string, string> = {
  refKind: "Reference Type", refNumber: "Reference Quotation / Invoice No", refEoNumber: "Reference EO No", customerName: "Customer Name", customerAddress: "Customer Address",
  eventName: "Event Name", eventDate: "Event Date", eventTime: "Event Time", deliveryTime: "Delivery Time", venue: "Venue", contactPerson: "Contact Person",
  contactPhone: "Contact Number", totalPax: "Total Pax", specialInstructions: "Special Instructions", setupRequirements: "Setup Requirements",
  additionalRemarks: "Additional Remarks", email: "Email", servingType: "Serving Type (PACK FOOD ...)", salesPerson: "Sales Person", bookedBy: "Booked By",
  foodReadyTime: "Food Must Be Ready", terms: "Terms", setUpTime: "Set Up Time", mealHeading: "Meal Heading", cateringNotes: "Set Up - Catering", kitchenNotes: "Set Up - Kitchen", deliveryDate: "Delivery Date", deliveryAddress: "Delivery Address / Venue", remarks: "Remarks",
  deliveredBy: "Delivered By", receivedBy: "Received By", menu: "Menu Line", items: "Item Line",
};

const lineText = (l: Line) => [l.description, l.quantity && `qty ${l.quantity}`, l.unit, l.remarks && `(${l.remarks})`].filter(Boolean).join(" ");

/** Before / after of every field and every menu line that changed (what the version history shows). */
export function diffOrder(before: Record<string, unknown>, after: Record<string, unknown>): Change[] {
  const out: Change[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const b = before[key];
    const a = after[key];
    if (Array.isArray(b) || Array.isArray(a)) {
      const bl = (Array.isArray(b) ? b : []) as Line[];
      const al = (Array.isArray(a) ? a : []) as Line[];
      const n = Math.max(bl.length, al.length);
      for (let i = 0; i < n; i++) {
        const bt = bl[i] ? lineText(bl[i]) : "";
        const at = al[i] ? lineText(al[i]) : "";
        if (bt !== at) out.push({ field: `${key}[${i}]`, label: `${FIELD_LABEL[key] ?? key} ${i + 1}`, before: bt || "(none)", after: at || "(removed)" });
      }
    } else if (s(b) !== s(a)) {
      out.push({ field: key, label: FIELD_LABEL[key] ?? key, before: s(b) || "(empty)", after: s(a) || "(empty)" });
    }
  }
  return out;
}

/** Cleans what a form sends: text trimmed, lines without any content dropped. */
export function cleanLines(lines: Line[]): Line[] {
  return lines
    .map((l) => ({ description: s(l.description), quantity: s(l.quantity), unit: s(l.unit), remarks: s(l.remarks) }))
    .filter((l) => l.description || l.quantity || l.unit || l.remarks);
}

export function cleanOrder(kind: DocKind, d: OrderData): OrderData {
  const flat = Object.fromEntries(Object.entries(d).filter(([, v]) => !Array.isArray(v)).map(([k, v]) => [k, s(v)]));
  if (kind === "eo") return { ...(flat as unknown as EoData), menu: cleanLines((d as EoData).menu ?? []) };
  return { ...(flat as unknown as DoData), items: cleanLines((d as DoData).items ?? []) };
}
