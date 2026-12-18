import { NextRequest } from "next/server";
import { laravel } from "@/src/core/API/client";

type RouteContext = { params: Promise<{ schoolSlug: string }> };

async function forward(request: NextRequest, context: RouteContext) {
  if (request.method !== "GET" && request.method !== "POST") {
    return Response.json({ message: "Méthode non autorisée." }, { status: 405 });
  }
  const origin = request.headers.get("origin");
  if (request.method === "POST" && origin && origin !== request.nextUrl.origin) {
    return Response.json({ message: "Origine de requête invalide." }, { status: 403 });
  }
  const { schoolSlug } = await context.params;
  if (!/^[a-z0-9-]{2,100}$/i.test(schoolSlug)) {
    return Response.json({ message: "Établissement introuvable." }, { status: 404 });
  }
  const endpoint = `/public/schools/${encodeURIComponent(schoolSlug)}/${request.method === "GET" ? "enrollment-options" : "student-enrollments"}`;
  const contentType = request.headers.get("content-type");
  const response = await laravel(endpoint, {
    method: request.method,
    body: request.method === "POST" ? await request.arrayBuffer() : undefined,
    headers: { Accept: "application/json", ...(contentType ? { "Content-Type": contentType } : {}) },
  });
  return Response.json(response.data ?? null, { status: response.status, headers: { "Cache-Control": "no-store" } });
}

export const GET = forward;
export const POST = forward;
