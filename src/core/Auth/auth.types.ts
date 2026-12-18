/** Types utilisateur et authentification. */
import type { TenantSummary } from "../Tenancy/tenant.types";

export type AccountKind = "staff" | "student" | "parent";

export interface SessionUser {
  id: string | number;
  name: string;
  email: string | null;
  mustChangePassword?: boolean;
}

export interface AuthContext {
  kind: AccountKind;
  user: SessionUser;
  roles: string[];
  permissions: string[];
  tenant: TenantSummary | null;
}
