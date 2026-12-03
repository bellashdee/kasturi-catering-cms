import type { DoData, EoData, DocKind, DocStatus } from "./types";
import { STATUS_LABEL } from "./types";

/**
 * One description of how a document looks (the "layout"). The screen preview / print page, the PDF, the Word file and the Excel file
 * are all drawn from it, so the four always say exactly the same thing.
 */
export type Logo = { bytes: Uint8Array; mime: "image/png" | "image/jpeg"; width: number; height: number };

export type Brand = {
  name: string;
  registrationNo: string;
  addressLines: string[];
  contactLine: string;
  headerNote: string;
  footerText: string;
  logo: Logo | null;
};

export type Block =
  | { t: "kv"; title?: string; rows: [string, string][] }
  | { t: "table"; title?: string; head: string[]; widths: number[]; align: ("l" | "c" | "r")[]; rows: string[][] }
  | { t: "text"; title: string; body: string }
  | { t: "sign"; boxes: { label: string; lines: string[] }[] };

export type LayoutDoc = {
  title: string;
  number: string;
  status: string;
  version: number;
  brand: Brand;
  meta: [string, string][];
  blocks: Block[];
  footer: string;
  filename: string;
};

export const MISSING = "[Missing information]";
const v = (x: string | null | undefined) => (x && x.trim() ? x.trim() : MISSING);
const plain = (x: string | null | undefined) => (x && x.trim() ? x.trim() : "-");

export function brandFrom(row: { name: string; registrationNo?: string | null; address?: string | null; phone?: string | null; email?: string | null; headerNote?: string | null; footerText?: string | null }, logo: Logo | null): Brand {
  const contact = [row.phone && `Tel: ${row.phone}`, row.email && `Email: ${row.email}`].filter(Boolean).join("   ");
  return {
    name: row.name,
    registrationNo: row.registrationNo ?? "",
    addressLines: (row.address ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    contactLine: contact,
    headerNote: row.headerNote ?? "",
    footerText: row.footerText ?? "",
    logo,
  };
}

/** "2026-12-05" -> "05 Dec 2026"; anything else (already text) is kept as it is. */
export function showDate(x: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x.trim());
  if (!m) return x.trim();
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m[2]) - 1];
  return `${m[3]} ${mon} ${m[1]}`;
}

function stamp(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kuala_Lumpur", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}

export type OrderRow = {
  kind: DocKind;
  docNumber: string;
  status: DocStatus;
  version: number;
  preparedByName: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  data: EoData | DoData;
};

export function eoLayout(row: OrderRow, brand: Brand): LayoutDoc {
  const d = row.data as EoData;
  const addr = d.customerAddress ? `${d.customerName}\n${d.customerAddress}` : d.customerName;
  const lines = d.menu.length ? d.menu : [];
  return {
    title: "EVENT ORDER",
    number: row.docNumber,
    status: STATUS_LABEL[row.status],
    version: row.version,
    brand,
    meta: [
      ["EO No", row.docNumber],
      ["Status", STATUS_LABEL[row.status]],
      ["Ref. Quotation / Invoice", v(d.refNumber)],
      ["Version", String(row.version)],
    ],
    blocks: [
      {
        t: "kv",
        title: "Event Details",
        rows: [
          ["Customer", v(addr)],
          ["Event Name", v(d.eventName)],
          ["Event Date", d.eventDate ? showDate(d.eventDate) : MISSING],
          ["Event Time", plain(d.eventTime)],
          ["Delivery Time", plain(d.deliveryTime)],
          ["Venue", v(d.venue)],
          ["Contact Person", v(d.contactPerson)],
          ["Contact Number", plain(d.contactPhone)],
          ["Total Pax", v(d.totalPax)],
        ],
      },
      {
        t: "table",
        title: "Menu Listing",
        head: ["No", "Menu / Food Description", "Qty", "Unit", "Remarks"],
        widths: [6, 52, 10, 10, 22],
        align: ["c", "l", "r", "c", "l"],
        rows: lines.length ? lines.map((l, i) => [String(i + 1), l.description || "-", l.quantity || "-", l.unit || "-", l.remarks]) : [["", MISSING, "", "", ""]],
      },
      { t: "text", title: "Special Instructions", body: plain(d.specialInstructions) },
      { t: "text", title: "Setup Requirements", body: plain(d.setupRequirements) },
      { t: "text", title: "Additional Remarks", body: plain(d.additionalRemarks) },
      {
        t: "sign",
        boxes: [
          { label: "Prepared By", lines: [`Name: ${row.preparedByName ?? ""}`, "Signature:", `Date: ${stamp(null)}`] },
          { label: "Approved By", lines: [`Name: ${row.approvedByName ?? ""}`, "Signature:", `Date: ${stamp(row.approvedAt)}`] },
        ],
      },
    ],
    footer: brand.footerText,
    filename: row.docNumber.replace(/[^A-Za-z0-9._-]+/g, "-"),
  };
}

export function doLayout(row: OrderRow, brand: Brand): LayoutDoc {
  const d = row.data as DoData;
  return {
    title: "DELIVERY ORDER",
    number: row.docNumber,
    status: STATUS_LABEL[row.status],
    version: row.version,
    brand,
    meta: [
      ["DO No", row.docNumber],
      ["Status", STATUS_LABEL[row.status]],
      ["Ref. EO No", v(d.refEoNumber)],
      ["Ref. Quotation / Invoice", v(d.refNumber)],
    ],
    blocks: [
      {
        t: "kv",
        title: "Delivery Details",
        rows: [
          ["Customer", v(d.customerName)],
          ["Delivery Date", d.deliveryDate ? showDate(d.deliveryDate) : MISSING],
          ["Delivery Time", v(d.deliveryTime)],
          ["Delivery Address / Venue", v(d.deliveryAddress)],
          ["Contact Person", v(d.contactPerson)],
          ["Contact Number", plain(d.contactPhone)],
        ],
      },
      {
        t: "table",
        title: "Items Delivered",
        head: ["No", "Menu / Item Description", "Qty", "Unit", "Remarks"],
        widths: [6, 52, 10, 10, 22],
        align: ["c", "l", "r", "c", "l"],
        rows: d.items.length ? d.items.map((l, i) => [String(i + 1), l.description || "-", l.quantity || "-", l.unit || "-", l.remarks]) : [["", MISSING, "", "", ""]],
      },
      { t: "text", title: "Remarks", body: plain(d.remarks) },
      {
        t: "sign",
        boxes: [
          { label: "Delivered By", lines: [`Name: ${d.deliveredBy}`, "Signature:", "Date & Time:"] },
          { label: "Received By", lines: [`Name: ${d.receivedBy}`, "Signature / Company Stamp:", "Date & Time Received:"] },
        ],
      },
    ],
    footer: brand.footerText,
    filename: row.docNumber.replace(/[^A-Za-z0-9._-]+/g, "-"),
  };
}

export function layoutFor(row: OrderRow, brand: Brand): LayoutDoc {
  return row.kind === "eo" ? eoLayout(row, brand) : doLayout(row, brand);
}

/** Fits a logo into a box, keeping its shape. */
export function fitLogo(l: Logo, maxW: number, maxH: number): { w: number; h: number } {
  const r = Math.min(maxW / l.width, maxH / l.height, 1e6);
  return { w: Math.round(l.width * r), h: Math.round(l.height * r) };
}
