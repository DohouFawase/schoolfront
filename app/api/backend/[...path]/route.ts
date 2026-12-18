import { NextRequest } from "next/server";
import { laravel } from "@/src/core/API/client";
import { authConfig } from "@/src/core/Auth/auth.config";
import { clearSession, getSession, saveSession } from "@/src/core/Auth/session";

type RouteContext = { params: Promise<{ path: string[] }> };
const allowedMethods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

async function forward(request: NextRequest, context: RouteContext) {
  if (!allowedMethods.has(request.method))
    return Response.json(
      { message: "Méthode non autorisée." },
      { status: 405 },
    );
  const origin = request.headers.get("origin");
  if (request.method !== "GET" && origin && origin !== request.nextUrl.origin) {
    return Response.json(
      { message: "Origine de requête invalide." },
      { status: 403 },
    );
  }
  const session = await getSession();
  if (!session) {
    await clearSession();
    return Response.json(
      { code: "SESSION_EXPIRED", message: "Votre session a expiré. Reconnectez-vous." },
      { status: 401 },
    );
  }
  const { path } = await context.params;
  if (
    !path.length ||
    path.some(
      (part) => !part || part === "." || part === ".." || part.includes("\\"),
    )
  ) {
    return Response.json({ message: "Chemin API invalide." }, { status: 400 });
  }
  const endpoint = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const isWrite = request.method !== "GET";
  const body = isWrite ? await request.arrayBuffer() : undefined;
  const accept = request.headers.get("accept") ?? "application/json";
  const requestContentType = request.headers.get("content-type");
  const requestBackend = (token: string, url: string) =>
    laravel(url, {
      method: request.method as "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
      body,
      token,
      school: session.kind === "staff" ? undefined : session.school,
      headers: { Accept: accept, ...(requestContentType ? { "Content-Type": requestContentType } : {}) },
      responseType: accept.includes("application/json") || accept.includes("*/*") ? "json" : "arraybuffer",
    });
  let response = await requestBackend(session.token, endpoint);
  if (response.status === 401 && session.kind === "staff") {
    const refreshed = await laravel(authConfig.api.refresh, {
      method: "POST",
      token: session.token,
    });
    if (
      refreshed.status >= 200 &&
      refreshed.status < 300 &&
      typeof refreshed.data?.access_token === "string"
    ) {
      session.token = refreshed.data.access_token;
      session.expiresAt =
        Date.now() + Number(refreshed.data.expires_in ?? 3600) * 1000;
      await saveSession(session);
      response = await requestBackend(session.token, endpoint);
    }
  }
  if (response.status === 401) {
    await clearSession();
    return Response.json(
      { code: "SESSION_EXPIRED", message: "Votre session a expiré. Reconnectez-vous." },
      { status: 401 },
    );
  }
  const data = response.data;
  let payload: string | ArrayBuffer;
  if (data instanceof ArrayBuffer) {
    payload = data;
  } else if (ArrayBuffer.isView(data)) {
    const bytes = new Uint8Array(data.byteLength);
    bytes.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    payload = bytes.buffer;
  } else {
    payload = typeof data === "string" ? data : JSON.stringify(data ?? null);
  }
  const headers = new Headers();
  const contentType = response.headers["content-type"];
  const disposition = response.headers["content-disposition"];
  if (typeof contentType === "string") headers.set("content-type", contentType);
  if (typeof disposition === "string") headers.set("content-disposition", disposition);
  headers.set("cache-control", "no-store");
  return new Response(payload, { status: response.status, headers });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
