import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { TenantSummary } from "../../core/Tenancy/tenant.types";

const tenantSlice = createSlice({
  name: "tenant",
  initialState: { active: null as TenantSummary | null, available: [] as TenantSummary[] },
  reducers: {
    setTenant(state, action: PayloadAction<TenantSummary | null>) { state.active = action.payload; },
    setAvailableTenants(state, action: PayloadAction<TenantSummary[]>) { state.available = action.payload; },
  },
});

export const { setTenant, setAvailableTenants } = tenantSlice.actions;
export default tenantSlice.reducer;
