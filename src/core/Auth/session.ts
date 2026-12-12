/** Session en cookies httpOnly (serveur uniquement). */
import { cookies } from "next/headers";
import type { AccountKind } from "./auth.types";
import type { TenantSummary } from "../Tenancy/tenant.types";

export interface Session {
  token: string;
  expiresAt: number;
  kind: AccountKind;
  school?: string;
  schoolId?: string | number;
  tenant?: TenantSummary | null;
  mustChangePassword?: boolean;
}

export const SESSION_COOKIE = "sf_session";

export async function getSession(): Promise<Session | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as Session;
    if (!session.token || !["staff", "student", "parent"].includes(session.kind) || session.expiresAt <= Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export async function saveSession(session: Session): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000)),
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
