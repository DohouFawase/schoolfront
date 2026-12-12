"use client";

import { useAppSelector } from "../../store/hooks";

export function useTenant() {
  return useAppSelector(({ tenant }) => ({ active: tenant.active, available: tenant.available }));
}
