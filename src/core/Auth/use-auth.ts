"use client";

import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { authAnonymous, authResolved } from "../../store/slices/auth.slice";
import { setTenant } from "../../store/slices/tenant.slice";
import { authPost } from "./auth.service";
import type { AuthContext } from "./auth.types";
import { saveTenantDisplay } from "../Tenancy/tenant-storage";

export function useAuth() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  async function signOut() {
    await authPost("logout");
    dispatch(authAnonymous());
    dispatch(setTenant(null));
    saveTenantDisplay(null);
  }
  function applyContext(context: AuthContext) {
    dispatch(authResolved(context));
    dispatch(setTenant(context.tenant));
    saveTenantDisplay(context.tenant);
  }
  return { ...auth, signOut, applyContext };
}
