"use client";

import type { ReactNode } from "react";
import { QueryProvider } from "./query-provider";
import { ReduxProvider } from "../store/provider";
import { AuthBootstrap } from "./auth-bootstrap";

export function AppProviders({ children }: { children: ReactNode }) {
  return <ReduxProvider><QueryProvider><AuthBootstrap />{children}</QueryProvider></ReduxProvider>;
}
