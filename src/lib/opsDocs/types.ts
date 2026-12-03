/** Document Management: AutoCount quotation / invoice -> Event Order (EO) -> Delivery Order (DO). Pure types, no imports. */

export type DocKind = "eo" | "do";
export const DOC_STATUSES = ["draft", "pending_review", "approved", "issued", "amended", "cancelled"] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];
export const STATUS_LABEL: Record<DocStatus, string> = {
  draft: "Draft",
  pending_review: "Pending Review",
  approved: "Approved",
  issued: "Issued",
  amended: "Amended",
  cancelled: "Cancelled",
};
export const KIND_LABEL: Record<DocKind, string> = { eo: "Event Order", do: "Delivery Order" };
export const SOURCE_KIND_LABEL: Record<string, string> = { quotation: "Quotation", invoice: "Invoice", other: "Other document" };

/** Everything is kept as text exactly as printed on the AutoCount document: nothing is recalculated. */
export type SourceItem = { description: string; quantity: string; unit: string; unitPrice: string; amount: string };

export type SourceData = {
  companyName: string;
  customerName: string;
  customerAddress: string;
  customerContact: string;
  customerEmail: string;
  salesPerson: string;
  contactPerson: string;
  terms: string;
  docNumber: string;
  docDate: string;
  eventName: string;
  eventDate: string;
  eventTime: string;
  deliveryTime: string;
  venue: string;
  totalPax: string;
  remarks: string;
  specialInstructions: string;
  setupRequirements: string;
  items: SourceItem[];
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
};

export type Line = { description: string; quantity: string; unit: string; remarks: string };

export type EoData = {
  refKind: string;
  refNumber: string;
  customerName: string;
  customerAddress: string;
  eventName: string;
  eventDate: string;
  eventTime: string;
  deliveryTime: string;
  venue: string;
  contactPerson: string;
  contactPhone: string;
  totalPax: string;
  menu: Line[];
  specialInstructions: string;
  setupRequirements: string;
  additionalRemarks: string;
  terms?: string; // payment terms as printed (carried to the Delivery Order)
  /** the fields below came with the "CATERING EVENT ORDER" format; older Event Orders do not have them (read them with ?? "") */
  email?: string;
  servingType?: string; // PACK FOOD, BUFFET, ...
  salesPerson?: string;
  bookedBy?: string;
  foodReadyTime?: string;
  mealHeading?: string; // BREAKFAST MENU, LUNCH MENU, ...
  cateringNotes?: string;
  kitchenNotes?: string;
};

export type DoData = {
  refEoNumber: string;
  refKind: string;
  refNumber: string;
  customerName: string;
  deliveryDate: string;
  deliveryTime: string;
  deliveryAddress: string;
  contactPerson: string;
  contactPhone: string;
  items: Line[];
  remarks: string;
  deliveredBy: string;
  receivedBy: string;
  /** the fields below came with the AutoCount-style Delivery Order; older Delivery Orders do not have them (read them with ?? "") */
  customerAddress?: string;
  terms?: string;
  setUpTime?: string;
  eventTime?: string;
  eventDate?: string;
};

export type OrderData = EoData | DoData;

export type Change = { field: string; label: string; before: string; after: string };

/** The companies that issue the AutoCount documents: the "Company (issued by)" choices. */
export const ISSUER_OPTIONS = [
  "KASTURI INDAH SDN BHD - KASTURI CATERING",
  "SIGNATURE SOLUTION SDN BHD - SIGNATURE SOLUTION CATERING & SIGNATURE SOLUTION SDN BHD",
] as const;

/** What the reader printed ("Kasturi Indah Sdn. Bhd.", "SIGNATURE SOLUTION CATERING") -> the matching choice; anything else is left as it is. */
export function matchIssuer(v: string): string {
  const x = v.trim();
  if (!x) return "";
  const exact = ISSUER_OPTIONS.find((o) => o.toLowerCase() === x.toLowerCase());
  if (exact) return exact;
  if (/kasturi/i.test(x)) return ISSUER_OPTIONS[0];
  if (/signature/i.test(x)) return ISSUER_OPTIONS[1];
  return x;
}
