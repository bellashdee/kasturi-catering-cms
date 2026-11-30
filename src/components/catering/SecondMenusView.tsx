import { MEAL_TYPE_LABEL, SERVICE_TYPE_LABEL } from "@/lib/catering/constants";
import { secondMenuAmount, type SecondChoice } from "@/lib/catering/days";
import { formatPrice, formatTime12 } from "@/lib/format";
import { MenuPoints } from "@/components/catering/MenuPoints";

/** The second menus of an event or a day: each with its menu, pax x price = amount (the amount counts in the event's total). */
export function SecondMenusView({ menus }: { menus: SecondChoice[] }) {
  if (menus.length === 0) return null;
  return (
    <div className="mt-2 space-y-2">
      {menus.map((c, i) => (
        <div key={i} className="rounded-lg border border-border bg-surface-alt p-3 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-text">Second menu{menus.length > 1 ? ` ${i + 1}` : ""}</span>
            {c.mealTypes.map((m) => <span key={m} className="text-text-muted">{MEAL_TYPE_LABEL[m] ?? m}</span>)}
            {c.serviceType && <span className="text-text-muted">· {SERVICE_TYPE_LABEL[c.serviceType] ?? c.serviceType}</span>}
            {c.eventTime && <span className="text-text-muted">· {formatTime12(c.eventTime)}</span>}
            <span className="ml-auto font-semibold text-text">
              {c.pax ?? 0} pax{c.pricePerMeal ? ` × ${formatPrice(c.pricePerMeal)} = ${formatPrice(secondMenuAmount(c))}` : " · price not set"}
            </span>
          </div>
          {c.menu && <MenuPoints text={c.menu} className="mt-1 text-text-secondary" />}
        </div>
      ))}
    </div>
  );
}
