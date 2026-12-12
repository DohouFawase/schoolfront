"use client";

import type { ReactNode } from "react";
import { usePermission } from "./use-permission";

export function PermissionGuard({ permission, anyOf, children, fallback = null }: {
  permission?: string;
  anyOf?: readonly string[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const access = usePermission();
  const allowed = permission ? access.can(permission) : anyOf ? access.canAny(anyOf) : false;
  return allowed ? children : fallback;
}
