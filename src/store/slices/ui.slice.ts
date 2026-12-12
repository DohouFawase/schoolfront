import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

const uiSlice = createSlice({
  name: "ui", initialState: { sidebarOpen: false, globalLoading: false },
  reducers: {
    setSidebarOpen(state, action: PayloadAction<boolean>) { state.sidebarOpen = action.payload; },
    setGlobalLoading(state, action: PayloadAction<boolean>) { state.globalLoading = action.payload; },
  },
});

export const { setSidebarOpen, setGlobalLoading } = uiSlice.actions;
export default uiSlice.reducer;
