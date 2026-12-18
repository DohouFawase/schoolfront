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
  const data = await response.json().catch(() => null) as { code?: string; message?: string; errors?: Record<string, string[]> } | null;
  if (!response.ok) {
    redirectIfSessionExpired(response.status, data?.code);
    throw new ApiError(data?.message ?? "La requête a échoué.", response.status, data?.errors);
  }
  return data as T;
}

function redirectIfSessionExpired(status: number, code?: string): void {
  if (
    status === 401 &&
    code === "SESSION_EXPIRED" &&
    typeof window !== "undefined" &&
    window.location.pathname !== "/login"
  ) {
    window.location.replace("/login");
  }
}

export async function apiDownload(path: string): Promise<Blob> {
  const response = await fetch(`/api/backend/${path.replace(/^\/+/, "")}`, {
    headers: { Accept: "application/pdf, application/octet-stream" },
    cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null) as { code?: string; message?: string } | null;
    redirectIfSessionExpired(response.status, data?.code);
    throw new ApiError(data?.message ?? "Le téléchargement a échoué.", response.status);
  }
  return response.blob();
}
