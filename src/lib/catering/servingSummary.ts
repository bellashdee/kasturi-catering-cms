import { MEAL_TYPE_LABEL, SERVICE_TYPE_LABEL } from "@/lib/catering/constants";
import { dateLabel } from "@/lib/catering/calendar";
import { secondMenusOf, type EventDay, type SecondChoice } from "@/lib/catering/days";
import type { ExtraItem } from "@/lib/catering/quotationRequest";

export type ServingLine = { menu: string; serving: string; meals: string; pax: number; price: number | null; amount: number };
export type ServingSummary = {
  lines: ServingLine[];
  /** pax and amount per type of serving (Buffet, Dome Set, Pack Food ...) */
  byServing: { serving: string; pax: number; amount: number }[];
  extras: { name: string; quantity: number; unitPrice: number; amount: number }[];
  totalPax: number;
  totalAmount: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const serviceName = (k: string | null | undefined) => (k ? SERVICE_TYPE_LABEL[k] ?? k : "Not set");
const mealsOf = (m: string[] | null | undefined) => (m ?? []).map((x) => MEAL_TYPE_LABEL[x] ?? x).join(", ");

type DayLike = Pick<EventDay, "serviceType" | "servicePax" | "secondServiceType" | "secondServicePax" | "pricePerPax" | "mealTypes"> & {
  secondMenus?: SecondChoice[];
  label?: string;
};

/**
 * Every menu of an event with its type of serving, pax, price and amount, summed up: pax and amount per type of serving, the
 * priced extra charges, the total pax (everybody served) and the total amount (all menus + extra charges).
 */
export function servingSummary(days: DayLike[], extraItems: ExtraItem[] | null | undefined): ServingSummary {
  const lines: ServingLine[] = [];
  for (const d of days) {
    const prefix = d.label ? `${d.label} · ` : "";
    const price = d.pricePerPax ?? null;
    if ((d.servicePax ?? 0) > 0 || d.serviceType) {
      lines.push({ menu: `${prefix}Main menu`, serving: serviceName(d.serviceType), meals: mealsOf(d.mealTypes), pax: d.servicePax ?? 0, price, amount: r2((d.servicePax ?? 0) * (price ?? 0)) });
    }
    if (d.secondServiceType && (d.secondServicePax ?? 0) > 0) {
      lines.push({ menu: `${prefix}Main menu (second service)`, serving: serviceName(d.secondServiceType), meals: mealsOf(d.mealTypes), pax: d.secondServicePax ?? 0, price, amount: r2((d.secondServicePax ?? 0) * (price ?? 0)) });
    }
    secondMenusOf(d).forEach((c, i, all) => {
      const p = c.pricePerMeal ?? null;
      lines.push({
        menu: `${prefix}${c.sessionName?.trim() || `Second menu${all.length > 1 ? ` ${i + 1}` : ""}`}`,
        serving: serviceName(c.serviceType),
        meals: mealsOf(c.mealTypes),
        pax: c.pax ?? 0,
        price: p,
        amount: r2((c.pax ?? 0) * (p ?? 0)),
      });
    });
  }
  const extras = (extraItems ?? [])
    .filter((x) => (x.itemName ?? "").trim() || x.unitPrice)
    .map((x) => ({ name: x.itemName, quantity: x.quantity ?? 0, unitPrice: x.unitPrice ?? 0, amount: r2((x.quantity ?? 0) * (x.unitPrice ?? 0)) }));
  const by = new Map<string, { serving: string; pax: number; amount: number }>();
  for (const l of lines) {
    const cur = by.get(l.serving) ?? { serving: l.serving, pax: 0, amount: 0 };
    cur.pax += l.pax;
    cur.amount = r2(cur.amount + l.amount);
    by.set(l.serving, cur);
  }
  const totalPax = lines.reduce((t, l) => t + l.pax, 0);
  const totalAmount = r2(lines.reduce((t, l) => t + l.amount, 0) + extras.reduce((t, x) => t + x.amount, 0));
  return { lines, byServing: [...by.values()], extras, totalPax, totalAmount };
}

/** The days of an event as the summary reads them: its separate days, or the event itself as one day. */
export function summaryDays(
  event: { service_type: string | null; service_pax: number | null; second_service_type: string | null; second_service_pax: number | null; price_per_pax: number | string | null; meal_types: string[] | null; second_menus: unknown },
  days: EventDay[],
): DayLike[] {
  if (days.length > 0) return days.map((d, i) => ({ ...d, label: `Day ${i + 1} (${dateLabel(d.dayDate, { day: "numeric", month: "short" })})` }));
  return [
    {
      serviceType: event.service_type ?? "",
      servicePax: event.service_pax ?? undefined,
      secondServiceType: event.second_service_type ?? "",
      secondServicePax: event.second_service_pax ?? undefined,
      pricePerPax: event.price_per_pax !== null ? Number(event.price_per_pax) : undefined,
      mealTypes: event.meal_types ?? [],
      secondMenus: Array.isArray(event.second_menus) ? (event.second_menus as SecondChoice[]) : [],
    },
  ];
}
