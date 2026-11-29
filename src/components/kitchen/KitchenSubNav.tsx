"use client";

import { useTabVisible } from "@/components/layout/SectionAccess";
import { WorkflowTabs, type WorkGroup } from "@/components/layout/WorkflowTabs";

/**
 * In the order of the kitchen's work: see the events to cook for, plan the cooking, ask Purchasing for what is missing, receive / check
 * the stock (and the restaurant's wastage), then the day's report. The kitchen staff roster and the menus / recipes are set up apart.
 */
const GROUPS: WorkGroup[] = [
  {
    title: "Daily work",
    steps: true,
    tabs: [
      { href: "/kitchen", label: "Production Schedule", match: (p) => p === "/kitchen" || /^\/kitchen\/[0-9a-f-]{36}$/.test(p) },
      { href: "/kitchen/plan", label: "Cooking Plan", match: (p) => p.startsWith("/kitchen/plan") },
      { href: "/kitchen/purchase-requests", label: "Purchase Requests", match: (p) => p.startsWith("/kitchen/purchase-requests") },
      { href: "/kitchen/stock", label: "Stock", match: (p) => p.startsWith("/kitchen/stock") },
      { href: "/kitchen/wastage", label: "Wastage", match: (p) => p.startsWith("/kitchen/wastage") },
      { href: "/kitchen/reports", label: "Daily Report", match: (p) => p.startsWith("/kitchen/reports") },
    ],
  },
  {
    title: "Kitchen staff",
    tabs: [{ href: "/kitchen/roster", label: "Duty Roster", match: (p) => p.startsWith("/kitchen/roster") }],
  },
  {
    title: "Menus & recipes",
    tabs: [
      { href: "/kitchen/packages", label: "Package Menu", match: (p) => p.startsWith("/kitchen/packages") },
      { href: "/kitchen/recipes", label: "Recipes", match: (p) => p.startsWith("/kitchen/recipes") },
    ],
  },
];

/* The tabs of one company only (the production schedule, cooking plan, purchase requests and package menus are the catering companies';
   the Wastage Log is O2 Life's) are left out by useTabVisible while that company is not viewed: see src/lib/companyPages.ts. */
export function KitchenSubNav() {
  const visible = useTabVisible();
  return <WorkflowTabs groups={GROUPS} show={(tab) => visible(tab.href)} />;
}
