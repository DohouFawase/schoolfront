/** Services d'authentification via les routes serveur Next.js. */
import type { AuthContext } from "./auth.types";

export interface AuthResult {
  ok: boolean;
  code?: string;
  message?: string;
  redirect?: string;
  errors?: Record<string, string[]>;
  context?: AuthContext;
}

export async function authPost(action: string, body: object = {}): Promise<AuthResult> {
  try {
    const response = await fetch(`/api/auth/${action}`, {
      method: action === "me" ? "GET" : "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      ...(action === "me" ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
    });
    const data = await response.json() as Omit<AuthResult, "ok">;
    return { ...data, ok: response.ok };
  } catch {
    return { ok: false, message: "Connexion impossible. Vérifiez votre réseau." };
  }
}
