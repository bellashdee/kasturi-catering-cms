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
};

export type OrderData = EoData | DoData;

export type Change = { field: string; label: string; before: string; after: string };
