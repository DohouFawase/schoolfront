"use client";

import { useEffect } from "react";
import { authPost } from "../core/Auth/auth.service";
import { useAppDispatch } from "../store/hooks";
import { authAnonymous, authLoading, authResolved } from "../store/slices/auth.slice";
import { setTenant } from "../store/slices/tenant.slice";
import { saveTenantDisplay } from "../core/Tenancy/tenant-storage";

export function AuthBootstrap() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    let active = true;
    dispatch(authLoading());
    void authPost("me").then((result) => {
      if (!active) return;
      if (result.ok && result.context) {
        dispatch(authResolved(result.context));
        dispatch(setTenant(result.context.tenant));
        saveTenantDisplay(result.context.tenant);
      } else {
        dispatch(authAnonymous());
        dispatch(setTenant(null));
        saveTenantDisplay(null);
      }
    });
    return () => { active = false; };
  }, [dispatch]);
  return null;
}
