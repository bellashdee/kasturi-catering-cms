import { JDT_EVENT_TYPE } from "@/lib/catering/constants";
import { formatTime12 } from "@/lib/format";

/** Short competition names, as on the JDT match calendar. */
const COMPETITION_SHORT: Record<string, string> = { "liga super": "LS", "super league": "LS", "piala malaysia": "PM", "piala fa": "FA" };

/** Short venue names, as on the JDT match calendar ("SSI", "LARKIN", "S. HANG JEBAT, MELAKA"). */
export function shortVenue(venue: string | null): string {
  const v = (venue ?? "").trim();
  if (!v) return "";
  const inBrackets = v.match(/\(([^)]+)\)/);
  if (inBrackets) return inBrackets[1].toUpperCase();
  return v.replace(/^Stadium\s+/i, /larkin/i.test(v) ? "" : "S. ").toUpperCase();
}

export type JdtMatchLabel = {
  /** home = at our venue (catering); away = played in another state / country (information only, no catering) */
  side: "home" | "away";
  /** e.g. "HOME LS", "AWAY SHOPEE CUP" */
  headline: string;
  /** e.g. "JDT FC VS KL CITY FC" */
  match: string;
  /** e.g. "8:15 PM / SSI" */
  whenWhere: string;
};

/** How a JDT match is written on the calendar, e.g. "HOME LS · JDT FC VS KL CITY FC · 8:15 PM / SSI"; null for another event. */
export function jdtMatchLabel(e: { eventType: string; eventName: string; eventTime: string; venue: string | null }): JdtMatchLabel | null {
  if (e.eventType !== JDT_EVENT_TYPE) return null;
  const away = /\bAWAY\b/i.test(e.eventName);
  let rest = e.eventName.replace(/^JDT Match\s*[–-]\s*/i, "").replace(/^AWAY:\s*/i, "").replace(/\s*\(no catering\)\s*$/i, "").trim();
  let competition = "";
  const comp = rest.match(/\s*\(([^)]+)\)\s*$/);
  if (comp) {
    competition = COMPETITION_SHORT[comp[1].trim().toLowerCase()] ?? comp[1].trim().toUpperCase();
    rest = rest.slice(0, comp.index).trim();
  }
  return {
    side: away ? "away" : "home",
    headline: [away ? "AWAY" : "HOME", competition].filter(Boolean).join(" "),
    match: rest.replace(/\bvs\b/gi, "VS").toUpperCase(),
    whenWhere: [e.eventTime ? formatTime12(e.eventTime) : "", shortVenue(e.venue)].filter(Boolean).join(" / "),
  };
}

/** Home matches in dark blue, away matches (another state, no catering) in red, as on the JDT match calendar. */
export const JDT_SIDE_STYLE: Record<JdtMatchLabel["side"], string> = {
  home: "border-l-[4px] border-blue-800 bg-blue-50 text-blue-900",
  away: "border-l-[4px] border-red-600 bg-red-50 text-red-700",
};
