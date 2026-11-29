"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { companyPageShown, viewedCompanyNames } from "@/lib/companyPages";

type Value = { o2Id: string | null; accessibleIds: string[]; allowedModules: string[] | null; companies: { id: string; name: string }[] };

const RestaurantViewContext = createContext<Value>({ o2Id: null, accessibleIds: [], allowedModules: null, companies: [] });

/** Tells the menus which company is O2 Life (the restaurant), which companies there are and which ones the signed-in member may see. */
export function RestaurantViewProvider({ o2Id, accessibleIds, allowedModules, companies, children }: Value & { children: React.ReactNode }) {
  return <RestaurantViewContext.Provider value={{ o2Id, accessibleIds, allowedModules, companies }}>{children}</RestaurantViewContext.Provider>;
}

/**
 * `shown(href)` is false for a page that belongs to none of the companies being viewed (see src/lib/companyPages.ts): the Restaurant
 * under Kasturi Indah, the JDT pages outside Signature Solution, the catering pages under O2 Life. All Companies shows every page.
 */
export function useCompanyPageShown() {
  const { companies, accessibleIds } = useContext(RestaurantViewContext);
  const requested = useSearchParams().get("company");
  const viewed = useMemo(() => viewedCompanyNames(companies, accessibleIds, requested), [companies, accessibleIds, requested]);
  return useCallback((href: string) => companyPageShown(href, viewed), [viewed]);
}

/**
 * True while O2 Life (Restoran Bara Ikan Bakar Senibong) is the only company being viewed: the menus then hide what is made for catering
 * events. Same rule as the server (`isRestaurantOnly`): the company in the address if the member may see it, else every company they may see.
 */
export function useRestaurantView(): boolean {
  const { o2Id, accessibleIds } = useContext(RestaurantViewContext);
  const requested = useSearchParams().get("company");
  if (!o2Id) return false;
  const target = requested && accessibleIds.includes(requested) ? [requested] : accessibleIds;
  return target.length === 1 && target[0] === o2Id;
}

/** True when O2 Life (the restaurant) is among the companies being viewed (alone, or inside All Companies): the Wastage Log tab is then shown. */
export function useIncludesRestaurant(): boolean {
  const { o2Id, accessibleIds } = useContext(RestaurantViewContext);
  const requested = useSearchParams().get("company");
  if (!o2Id) return false;
  const target = requested && accessibleIds.includes(requested) ? [requested] : accessibleIds;
  return target.includes(o2Id);
}

/**
 * True when every one of these companies is O2 Life (the restaurant): the AutoCount Invoice No. (the customer invoice of an event) is then
 * not asked, and nothing is sent for it. Use the company picked in the form, not the one viewed.
 */
export function useAllRestaurant(companyIds: string[]): boolean {
  const { o2Id } = useContext(RestaurantViewContext);
  return !!o2Id && companyIds.length > 0 && companyIds.every((id) => id === o2Id);
}

/** Whether the member may open this module (null = every module). */
export function useCanOpenModule(key: string): boolean {
  const { allowedModules } = useContext(RestaurantViewContext);
  return !allowedModules || allowedModules.includes(key);
}
