import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AccountKind, AuthContext, SessionUser } from "../../core/Auth/auth.types";

interface AuthState {
  status: "unknown" | "loading" | "authenticated" | "anonymous";
  kind: AccountKind | null;
  user: AuthContext["user"] | null;
  roles: string[];
  permissions: string[];
  error: string | null;
}

const initialState: AuthState = { status: "unknown", kind: null, user: null, roles: [], permissions: [], error: null };

const authSlice = createSlice({
  name: "auth", initialState,
  reducers: {
    authLoading(state) { state.status = "loading"; state.error = null; },
    authResolved(state, action: PayloadAction<AuthContext>) {
      state.status = "authenticated"; state.kind = action.payload.kind; state.user = action.payload.user;
      state.roles = action.payload.roles; state.permissions = action.payload.permissions; state.error = null;
    },
    authUserUpdated(state, action: PayloadAction<Partial<SessionUser>>) {
      if (state.user) state.user = { ...state.user, ...action.payload };
    },
    authAnonymous() { return { ...initialState, status: "anonymous" as const }; },
    authFailed(state, action: PayloadAction<string>) { state.status = "anonymous"; state.error = action.payload; },
  },
});

export const { authLoading, authResolved, authUserUpdated, authAnonymous, authFailed } = authSlice.actions;
export default authSlice.reducer;
