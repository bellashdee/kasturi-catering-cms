/**
 * The companies that do catering (food preparation for events): Kasturi Indah and Signature Solution.
 * O2 Life runs a restaurant, so the event pages (Event P&L tagging, Document Management: Event Order / Delivery Order) leave it out.
 */
export const CATERING_COMPANY_IDS: readonly string[] = [
  "a57fb12e-e446-4ede-9e35-f7eed46058c2", // Kasturi Indah
  "bf86ef51-fc00-4331-aef6-a0deaee07183", // Signature Solution
];

export function onlyCatering<T extends { id: string }>(list: T[]): T[] {
  return list.filter((c) => CATERING_COMPANY_IDS.includes(c.id));
}
