/**
 * O2 Life Sdn Bhd is the company registered for the restaurant Restoran Bara Ikan Bakar Senibong: it sells meals over the counter, it has no
 * catering events, no customer invoices and no event P&L. While O2 Life is the ONLY company being viewed (chosen in the side bar, or the only one
 * the person may see), the pages made for catering are hidden and a direct address to one of them goes to a restaurant page instead.
 * "All companies" and the other two companies are not touched.
 */
import { companyPageRedirect, O2_LIFE } from "@/lib/companyPages";

export const RESTAURANT_COMPANY_NAME = O2_LIFE;

type NamedCompany = { id: string; name: string };

/** True when the company ids being looked at are exactly O2 Life (the same rule as resolveCompanyScope: an id the person may not see is ignored). */
export function isRestaurantOnly(companies: NamedCompany[], accessibleIds: string[], requestedId?: string | null): boolean {
  const o2 = companies.find((c) => c.name === RESTAURANT_COMPANY_NAME);
  if (!o2) return false;
  const target = requestedId && accessibleIds.includes(requestedId) ? [requestedId] : accessibleIds;
  return target.length === 1 && target[0] === o2.id;
}

/** Same check for a page that already worked out its target company ids. */
export function isRestaurantScope(companies: NamedCompany[], targetCompanyIds: string[]): boolean {
  const o2 = companies.find((c) => c.name === RESTAURANT_COMPANY_NAME);
  return !!o2 && targetCompanyIds.length === 1 && targetCompanyIds[0] === o2.id;
}

/** The restaurant's own names for the modules in the side bar and the page title (a module not listed keeps its name). */
export const RESTAURANT_MODULE_LABEL: Record<string, string> = {
  kitchen: "Kitchen & Stock",
};

/** Where an address made for catering goes in the restaurant view (null = the page is for every company, or the restaurant's: leave it). */
export function restaurantRedirect(pathname: string): string | null {
  return companyPageRedirect(pathname, [RESTAURANT_COMPANY_NAME]);
}
