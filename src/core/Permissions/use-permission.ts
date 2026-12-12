"use client";

import { useAppSelector } from "../../store/hooks";
import { hasAllPermissions, hasAnyPermission, hasPermission, hasRole, isSuperAdmin } from "./permission.service";

export function usePermission() {
  const context = useAppSelector(({ auth }) => ({ roles: auth.roles, permissions: auth.permissions }));
  return {
    can: (permission: string) => hasPermission(context, permission),
    canAny: (permissions: readonly string[]) => hasAnyPermission(context, permissions),
    canAll: (permissions: readonly string[]) => hasAllPermissions(context, permissions),
    hasRole: (role: string) => hasRole(context, role),
    isSuperAdmin: isSuperAdmin(context),
  };
}
