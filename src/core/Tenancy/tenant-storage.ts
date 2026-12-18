import type { TenantSummary } from "./tenant.types";

const KEY = "sf_active_tenant_display";

/** Cache d'affichage uniquement: l'accès réel vient toujours du cookie et de Laravel. */
export function readTenantDisplay(): TenantSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null");
    if (!value || typeof value !== "object") return null;
    const tenant = value as Partial<TenantSummary>;
    return tenant.id !== undefined && typeof tenant.name === "string" && typeof tenant.slug === "string"
      ? { id: tenant.id, name: tenant.name, slug: tenant.slug, logo_url: typeof tenant.logo_url === "string" ? tenant.logo_url : null }
      : null;
  } catch { return null; }
}

export function saveTenantDisplay(tenant: TenantSummary | null): void {
  if (typeof window === "undefined") return;
  if (tenant) window.sessionStorage.setItem(KEY, JSON.stringify(tenant));
  else window.sessionStorage.removeItem(KEY);
}
