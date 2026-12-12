import { apiRequest } from "../API/interceptors";
import type { TenantSummary } from "./tenant.types";

export async function listMySchools(): Promise<TenantSummary[]> {
  const rows = await apiRequest<Array<Partial<TenantSummary>>>("schools");
  return rows.filter((row): row is TenantSummary => row.id !== undefined && typeof row.name === "string" && typeof row.slug === "string");
}
