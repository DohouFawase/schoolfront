"use client";

import { Suspense, type ReactNode } from "react";
import { QueryProvider } from "./query-provider";
import { ReduxProvider } from "../store/provider";
import { AuthBootstrap } from "./auth-bootstrap";

export function AppProviders({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="min-h-screen" />}><ReduxProvider><QueryProvider><AuthBootstrap />{children}</QueryProvider></ReduxProvider></Suspense>;
}
