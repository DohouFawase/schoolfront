import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/auth.slice";
import preferencesReducer from "./slices/preferences.slice";
import tenantReducer from "./slices/tenant.slice";
import uiReducer from "./slices/ui.slice";

export const makeStore = () => configureStore({
  reducer: { auth: authReducer, preferences: preferencesReducer, tenant: tenantReducer, ui: uiReducer },
  devTools: process.env.NODE_ENV !== "production",
});

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
