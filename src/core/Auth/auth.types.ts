/** Types utilisateur et authentification. */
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
  tenant: { id: string | number; name: string; slug: string } | null;
}
