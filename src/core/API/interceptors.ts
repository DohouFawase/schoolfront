import { ApiError } from "./api-error";
import type { ApiRequestOptions } from "./api.types";

/** Client navigateur: toutes les requêtes métier transitent par le BFF Next. */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, headers, ...init } = options;
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`/api/backend/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers: { Accept: "application/json", ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}), ...headers },
    ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null) as { message?: string; errors?: Record<string, string[]> } | null;
  if (!response.ok) throw new ApiError(data?.message ?? "La requête a échoué.", response.status, data?.errors);
  return data as T;
}
