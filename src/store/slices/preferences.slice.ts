import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

const preferencesSlice = createSlice({
  name: "preferences",
  initialState: { locale: "fr", theme: "light" as "light" | "dark" },
  reducers: {
    setLocale(state, action: PayloadAction<string>) { state.locale = action.payload; },
    setTheme(state, action: PayloadAction<"light" | "dark">) { state.theme = action.payload; },
  },
});

export const { setLocale, setTheme } = preferencesSlice.actions;
export default preferencesSlice.reducer;
