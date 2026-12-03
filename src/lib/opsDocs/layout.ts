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
  /** company stamp + signature; printed in "Approved By" only once the document is approved */
  stamp: Logo | null;
  /** the round company stamp on its own; printed in the Delivery Order once it is approved */
  chop: Logo | null;
};

/** One line (paragraph) inside a panel cell. size is in points; bg fills the whole line, hl only highlights the words. */
export type Para = { text: string; b?: boolean; u?: boolean; c?: boolean; size?: number; fg?: string; bg?: string; hl?: string };

export type Block =
  | { t: "panel"; widths: number[]; heads?: { text: string; bg?: string }[]; cells: Para[][] }
  | { t: "kv"; title?: string; rows: [string, string][] }
  | { t: "table"; title?: string; head: string[]; widths: number[]; align: ("l" | "c" | "r")[]; rows: string[][] }
  | { t: "text"; title: string; body: string }
  | { t: "sign"; boxes: { label: string; lines: string[]; image?: Logo }[] };

export type LayoutDoc = {
  title: string;
  number: string;
  status: string;
  version: number;
  brand: Brand;
  meta: [string, string][];
  /** true: logo and company line in the middle of the page (the Event Order look); false: logo left, company details right */
  centered?: boolean;
  /** the small line under the company address, e.g. "EO #: ... Ref: ..." (centered look only) */
  refLine?: string;
  blocks: Block[];
  footer: string;
  filename: string;
};

export const MISSING = "[Missing information]";
const v = (x: string | null | undefined) => (x && x.trim() ? x.trim() : MISSING);
const plain = (x: string | null | undefined) => (x && x.trim() ? x.trim() : "-");

export function brandFrom(row: { name: string; registrationNo?: string | null; address?: string | null; phone?: string | null; email?: string | null; headerNote?: string | null; footerText?: string | null }, logo: Logo | null, stamp: Logo | null = null, chop: Logo | null = null): Brand {
  const contact = [row.phone && `Tel: ${row.phone}`, row.email && `Email: ${row.email}`].filter(Boolean).join("   ");
  return {
    name: row.name,
    registrationNo: row.registrationNo ?? "",
    addressLines: (row.address ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    contactLine: contact,
    headerNote: row.headerNote ?? "",
    footerText: row.footerText ?? "",
    logo,
    stamp,
    chop,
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

const YELLOW = "FFFF00";
const RED = "EE0000";
const WHITE = "FFFFFF";
const textLines = (x: string | null | undefined): string[] => (x ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
/** "30" -> "30 PAX"; "30 pax" stays "30 PAX" */
const paxText = (x: string | null | undefined) => {
  const t = (x ?? "").trim();
  if (!t) return MISSING;
  return /pax|orang|guest|person|org/i.test(t) ? t.toUpperCase() : `${t} PAX`;
};

export function eoLayout(row: OrderRow, brand: Brand): LayoutDoc {
  const d = row.data as EoData;
  const approved = row.status === "approved" || row.status === "issued"; // the stamp is never printed on a draft
  const g = (k: keyof EoData) => ((d[k] as string | undefined) ?? "").toString();
  const menuLines: Para[] = d.menu.length
    ? d.menu.map((l) => ({
        text: [l.description, [l.quantity, l.unit].filter(Boolean).join(" ") && `(${[l.quantity, l.unit].filter(Boolean).join(" ")})`, l.remarks && `- ${l.remarks}`].filter(Boolean).join(" "),
        c: true,
      }))
    : [{ text: MISSING, c: true }];
  const when = (label: string, val: string, required: boolean): Para => ({ text: `${label}: ${val.trim() ? val.trim().toUpperCase() : required ? MISSING : "-"}`, b: true, c: true, fg: WHITE, bg: RED });
  const section = (title: string, body: string[]): Para[] => [{ text: title, b: true, u: true, hl: YELLOW }, ...body.map((text) => ({ text })), { text: "" }];
  const catering = [...textLines(g("cateringNotes")), ...textLines(d.setupRequirements)];
  const right: Para[] = [
    ...section("CATERING", catering.length ? catering : ["-"]),
    ...section("KITCHEN", textLines(g("kitchenNotes")).length ? textLines(g("kitchenNotes")) : ["-"]),
    ...(textLines(d.specialInstructions).length ? section("SPECIAL INSTRUCTIONS", textLines(d.specialInstructions)) : []),
    ...(textLines(d.additionalRemarks).length ? section("REMARKS", textLines(d.additionalRemarks)) : []),
  ];
  const left: Para[] = [
    ...(g("mealHeading").trim() ? [{ text: g("mealHeading").trim().toUpperCase(), b: true, u: true, c: true } as Para, { text: "" }] : []),
    ...menuLines,
    { text: "" },
    when("EVENT TIME", d.eventTime, true),
    when("FOOD MUST BE READY", g("foodReadyTime"), false),
    when("DELIVERY TIME", d.deliveryTime, false),
  ];
  const contact = d.contactPhone || d.contactPerson ? [d.contactPhone, d.contactPerson && `(${d.contactPerson})`].filter(Boolean).join(" ") : "";
  return {
    title: "CATERING EVENT ORDER",
    number: row.docNumber,
    status: STATUS_LABEL[row.status],
    version: row.version,
    brand,
    meta: [],
    centered: true,
    refLine: `EO #: ${row.docNumber}     Ref ${d.refKind === "quotation" ? "Quotation" : "Invoice"}: ${d.refNumber || MISSING}     Status: ${STATUS_LABEL[row.status]}     Version: ${row.version}`,
    blocks: [
      {
        t: "panel",
        widths: [54, 46],
        cells: [
          [
            { text: `Company: ${v(d.customerName)}`, b: true, size: 11 },
            { text: `Address: ${d.customerAddress.trim() ? d.customerAddress.trim() : "-"}`, size: 11 },
            { text: "" },
            { text: g("servingType").trim() ? g("servingType").trim().toUpperCase() : MISSING, b: true, c: true, size: 20, hl: YELLOW },
            { text: paxText(d.totalPax), b: true, c: true, size: 20, hl: YELLOW },
          ],
          [
            { text: `Contact No: ${contact || "-"}`, size: 11 },
            { text: `Email: ${plain(g("email"))}`, size: 11 },
            { text: `Event Date: ${d.eventDate ? showDate(d.eventDate) : MISSING}`, size: 11, b: true },
            { text: `Event Venue: ${v(d.venue)}`, size: 11, b: true },
            ...(d.eventName.trim() ? [{ text: `Event: ${d.eventName.trim()}`, size: 11 } as Para] : []),
          ],
        ],
      },
      {
        t: "panel",
        widths: [54, 46],
        cells: [[{ text: `Sales Person: ${g("salesPerson").trim()}`, b: true, size: 11 }], [{ text: `Booked by: ${g("bookedBy").trim()}`, b: true, size: 11 }]],
      },
      {
        t: "panel",
        widths: [54, 46],
        heads: [
          { text: "MENU/FOOD", bg: YELLOW },
          { text: "SET UP", bg: YELLOW },
        ],
        cells: [left, right],
      },
      {
        t: "sign",
        boxes: [
          { label: "Prepared By", lines: [`Name: ${row.preparedByName ?? ""}`, "Signature:", `Date: ${stamp(null)}`] },
          { label: "Approved By", lines: [`Name: ${row.approvedByName ?? ""}`, "Signature / Company Stamp:", `Date: ${stamp(row.approvedAt)}`], ...(approved && brand.stamp ? { image: brand.stamp } : {}) },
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
    centered: true,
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
          { label: "Delivered By", lines: [`Name: ${d.deliveredBy}`, "Signature / Company Stamp:", "Date & Time:"], ...((row.status === "approved" || row.status === "issued") && brand.chop ? { image: brand.chop } : {}) },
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

/** The biggest a company stamp is printed (points): about 3.5 cm high, like a real chop. Same in the screen, PDF and Word file. */
export const STAMP_MAX = { w: 110, h: 100 };
