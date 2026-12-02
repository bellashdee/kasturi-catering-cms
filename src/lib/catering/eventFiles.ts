/** The files kept with an event for the staff to refer to: the invoice and the BEO (Banquet Event Order). */
export const EVENT_FILE_KINDS = ["catering_invoice", "catering_beo"] as const;
export type EventFileKind = (typeof EVENT_FILE_KINDS)[number];
export const EVENT_FILE_LABEL: Record<EventFileKind, string> = { catering_invoice: "Invoice", catering_beo: "BEO" };

export type EventFile = { id: string; kind: EventFileKind; name: string; uploadedAt: string; uploadedBy: string; mine: boolean };
