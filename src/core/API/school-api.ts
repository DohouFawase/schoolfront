import { apiRequest } from "./interceptors";

const encode = (value: string | number) => encodeURIComponent(String(value));

/** API Laravel tenant-scoped: l'identifiant d'école vient du tenant Redux actif. */
export function schoolPath(schoolId: string | number, path: string): string {
  return `schools/${encode(schoolId)}/${path.replace(/^\/+/, "")}`;
}

/** API des portails dont le tenant est transporté par le proxy dans le sous-domaine. */
export function portalPath(kind: "parent" | "student", path: string): string {
  return `${kind}/${path.replace(/^\/+/, "")}`;
}

export const schoolApi = {
  get: <T>(schoolId: string | number, path: string, query?: Record<string, string | number | boolean | null | undefined>) => {
    const params = new URLSearchParams();
    Object.entries(query ?? {}).forEach(([key, value]) => { if (value !== null && value !== undefined && value !== "") params.set(key, String(value)); });
    const suffix = params.size ? `?${params.toString()}` : "";
    return apiRequest<T>(`${schoolPath(schoolId, path)}${suffix}`);
  },
  post: <T>(schoolId: string | number, path: string, body: unknown) => apiRequest<T>(schoolPath(schoolId, path), { method: "POST", body }),
  patch: <T>(schoolId: string | number, path: string, body: unknown) => apiRequest<T>(schoolPath(schoolId, path), { method: "PATCH", body }),
  put: <T>(schoolId: string | number, path: string, body: unknown) => apiRequest<T>(schoolPath(schoolId, path), { method: "PUT", body }),
  delete: <T>(schoolId: string | number, path: string) => apiRequest<T>(schoolPath(schoolId, path), { method: "DELETE" }),
};

export const portalApi = {
  get: <T>(kind: "parent" | "student", path: string) => apiRequest<T>(portalPath(kind, path)),
  post: <T>(kind: "parent" | "student", path: string, body: unknown) => apiRequest<T>(portalPath(kind, path), { method: "POST", body }),
  patch: <T>(kind: "parent" | "student", path: string, body: unknown) => apiRequest<T>(portalPath(kind, path), { method: "PATCH", body }),
  put: <T>(kind: "parent" | "student", path: string, body: unknown) => apiRequest<T>(portalPath(kind, path), { method: "PUT", body }),
  delete: <T>(kind: "parent" | "student", path: string) => apiRequest<T>(portalPath(kind, path), { method: "DELETE" }),
};
