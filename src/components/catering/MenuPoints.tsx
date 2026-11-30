import { menuRows } from "@/lib/catering/days";

/** A menu as numbered points, one menu item on each line (a "-", "•" or "1." typed in front of an item is not repeated). */
export function MenuPoints({ text, className = "" }: { text: string; className?: string }) {
  return (
    <ol className={`list-decimal space-y-0.5 pl-5 ${className}`}>
      {menuRows(text).map((item, i) => (
        <li key={i}>{item.replace(/^(?:[-–•*]|\d+[.)])\s+/, "")}</li>
      ))}
    </ol>
  );
}
