import type { Family } from "./types";

export interface RoleDef {
  slug: string;
  name: string;
  family: Family;
}

// Approved role lists. Add roles here to extend the app.
export const ROLES: RoleDef[] = [
  { slug: "sde1", name: "SDE1", family: "tech" },
  { slug: "sde2", name: "SDE2", family: "tech" },
  { slug: "product-manager", name: "Product Manager", family: "tech" },
  { slug: "hr", name: "HR", family: "non-tech" },
  { slug: "growth", name: "Growth", family: "non-tech" },
  { slug: "business-development", name: "Business Development", family: "non-tech" },
];

export const FAMILIES: { id: Family; label: string }[] = [
  { id: "tech", label: "Tech" },
  { id: "non-tech", label: "Non-tech" },
];

export const roleBySlug = (slug: string) => ROLES.find((r) => r.slug === slug);
