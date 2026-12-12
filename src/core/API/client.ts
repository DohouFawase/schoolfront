/**
 * Axios HTTP client.
 * Configuration centralisée de Laravel API.
 */

import "server-only";
import axios, { type AddressFamily } from "axios";
import { lookup as dnsLookup } from "node:dns";



const API_URL = (process.env.LARAVEL_API_URL
  ? `${process.env.LARAVEL_API_URL.replace(/\/+$/, "")}/api/v1`
  : process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1").replace(/\/+$/, "");
const BASE_DOMAIN = process.env.SCHOOL_TENANT_BASE_DOMAIN ?? "localhost";
const API_ORIGIN = new URL(API_URL);
const IS_LOCAL_API = ["localhost", "127.0.0.1", "::1"].includes(API_ORIGIN.hostname);

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
  responseType?: "json" | "arraybuffer";
  /** Sous-domaine de l'école : portails élève et parent. */
  school?: string;
}

export function laravel(path: string, { method = "GET", body, token, school, headers: extraHeaders, responseType }: Options = {}) {
  const tenantBaseUrl = school && IS_LOCAL_API
    ? new URL(API_URL)
    : null;
  if (tenantBaseUrl) {
    tenantBaseUrl.hostname = `${school}.${BASE_DOMAIN}`;
  }

  return axios.request({
    baseURL: tenantBaseUrl?.toString().replace(/\/+$/, "") ?? API_URL,
    url: path,
    method,
    data: body,
    headers: {
      Accept: "application/json",
      ...extraHeaders,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(school && !tenantBaseUrl && { Host: `${school}.${BASE_DOMAIN}` }),
    },
    ...(tenantBaseUrl ? {
      proxy: false,
      lookup: (_hostname, _options, callback) => {
        dnsLookup(API_ORIGIN.hostname, (error, address, family) => callback(error, address, family as AddressFamily));
      },
    } : {}),
    timeout: 15000,
    ...(responseType ? { responseType } : {}),
    validateStatus: () => true,
  });
}
