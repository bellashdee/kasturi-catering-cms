/**
 * Each company has its own pages ("Lain company, lain dia punya paparan"). While one company is chosen in "Viewing" (or a member may see
 * only some companies), the pages that belong to none of the companies being viewed are hidden from the side bar and the tabs, and a direct
 * address to one of them goes to a page of that company instead. "All Companies" (every company) keeps every page.
 *
 * - Kasturi Indah: catering (events, customers, invoices, deliveries).
 * - Signature Solution: catering too, plus the JDT FC match food (Signature Dashboard, JDT Snacks).
 * - O2 Life: the restaurant Restoran Bara Ikan Bakar Senibong (Restaurant module, wastage, Monthly Breakdown); it buys from suppliers on
 *   invoice only, so the buying steps made for event menus (kitchen requests, quotes, purchase orders, notes, SOA) are not its pages.
 *
 * A page not listed here is for every company. The member's own access (modules and sub-categories in Settings) still applies on top.
 */
export const KASTURI = "Kasturi Indah";
export const O2_LIFE = "O2 Life";
export const SIGNATURE = "Signature Solution";

type Rule = { match: (pathname: string) => boolean; owners: string[]; to: string };

const under = (root: string) => (p: string) => p === root || p.startsWith(`${root}/`);
const anyOf = (...matchers: ((p: string) => boolean)[]) => (p: string) => matchers.some((m) => m(p));

const CATERING = [KASTURI, SIGNATURE];

const RULES: Rule[] = [
  // ---- O2 Life only (the restaurant)
  { match: under("/restaurant"), owners: [O2_LIFE], to: "/" },
  { match: under("/kitchen/wastage"), owners: [O2_LIFE], to: "/kitchen/stock" },
  { match: under("/reports/monthly-breakdown"), owners: [O2_LIFE], to: "/reports" },
  // ---- Signature Solution only (JDT FC)
  { match: under("/signature-dashboard"), owners: [SIGNATURE], to: "/" },
  { match: under("/supplier-procurement/jdt-snacks"), owners: [SIGNATURE], to: "/supplier-procurement" },
  // ---- catering companies (Kasturi Indah, Signature Solution): not the restaurant
  // Catering: events, calendar, quotation requests, customers of events, event report, import
  { match: under("/catering"), owners: CATERING, to: "/reports" },
  // Admin & Finance: Event P&L, Customer Invoices, Payments Received (customer money for events)
  { match: anyOf(under("/finance/event-pnl"), under("/finance/invoices"), under("/finance/payment-proofs"), under("/finance/receive-payments")), owners: CATERING, to: "/admin" },
  // Reports about events and customer invoices, and the driver report
  {
    match: anyOf(under("/reports/catering"), under("/reports/event-summary"), under("/reports/revenue"), under("/reports/customer-outstanding"), under("/reports/invoice-listing"), under("/reports/driver")),
    owners: CATERING,
    to: "/reports",
  },
  // Operation Management (deliveries, drivers, vehicles, maintenance, attendance, dashboard)
  { match: under("/driver-logistics"), owners: CATERING, to: "/reports" },
  // Kitchen: the production schedule of events (and one production order), the cooking plan, the package menus, purchase requests from an event menu
  {
    match: anyOf((p) => p === "/kitchen" || p === "/kitchen/new" || /^\/kitchen\/[0-9a-f-]{36}$/.test(p), under("/kitchen/plan"), under("/kitchen/packages"), under("/kitchen/purchase-requests")),
    owners: CATERING,
    to: "/kitchen/recipes",
  },
  // Supplier & Procurement: the buying steps for event menus (kitchen requests, supplier quotes, purchase orders, credit / debit notes, SOA)
  {
    match: anyOf(
      under("/supplier-procurement/kitchen-requests"),
      under("/supplier-procurement/price-quotes"),
      under("/supplier-procurement/orders"),
      under("/supplier-procurement/requests"),
      under("/supplier-procurement/notes"),
      under("/supplier-procurement/soa"),
    ),
    owners: CATERING,
    to: "/supplier-procurement/invoices",
  },
];

type NamedCompany = { id: string; name: string };

/** The names of the companies being viewed: the company in the address if the member may see it, else every company they may see. */
export function viewedCompanyNames(companies: NamedCompany[], accessibleIds: string[], requestedId?: string | null): string[] {
  const target = requestedId && accessibleIds.includes(requestedId) ? [requestedId] : accessibleIds;
  return companies.filter((c) => target.includes(c.id)).map((c) => c.name);
}

/** Where this address goes while only these companies are viewed (null = it belongs to one of them, or to every company: leave it). */
export function companyPageRedirect(pathname: string, viewedNames: string[]): string | null {
  if (viewedNames.length === 0) return null;
  const rule = RULES.find((r) => r.match(pathname));
  if (!rule || rule.owners.some((o) => viewedNames.includes(o))) return null;
  return rule.to;
}

/** True when the address is limited to some companies (the proxy then has to know which companies are viewed). */
export function isCompanyPage(pathname: string): boolean {
  return RULES.some((r) => r.match(pathname));
}

/** True when a page (a link of the side bar or a tab) belongs to one of the companies viewed, or to every company. */
export function companyPageShown(href: string, viewedNames: string[]): boolean {
  return companyPageRedirect(href.split("?")[0], viewedNames) === null;
}
