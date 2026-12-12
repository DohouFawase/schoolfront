import type { PermissionContext } from "./permission.types";

export const hasPermission = (context: PermissionContext | null | undefined, permission: string): boolean =>
  Boolean(context?.permissions.includes(permission));
export const hasAnyPermission = (context: PermissionContext | null | undefined, permissions: readonly string[]): boolean =>
  permissions.some((permission) => hasPermission(context, permission));
export const hasAllPermissions = (context: PermissionContext | null | undefined, permissions: readonly string[]): boolean =>
  permissions.every((permission) => hasPermission(context, permission));
export const hasRole = (context: PermissionContext | null | undefined, role: string): boolean =>
  Boolean(context?.roles.includes(role));
export const isSuperAdmin = (context: PermissionContext | null | undefined): boolean => hasRole(context, "Super Admin");
