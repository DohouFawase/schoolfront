import { authSchemas } from "@/src/schemas/auth.schema";
import { authConfig } from "@/src/core/Auth/auth.config";
import { backendBaseError, currentContext, login, logout } from "@/src/core/Auth/auth-server";
import { laravel } from "@/src/core/API/client";
import { clearSession, getSession, saveSession } from "@/src/core/Auth/session";

type RouteContext = { params: Promise<{ action: string }> };
const endpointByAction: Record<string, string> = {
  register: authConfig.api.register,
  forgot: authConfig.api.forgot,
  reset: authConfig.api.reset,
  verify: authConfig.api.verify,
  resend: authConfig.api.resend,
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { action } = await params;
  if (action !== "me") return Response.json({ message: "Action inconnue." }, { status: 404 });
  const context = await currentContext();
  if (!context) {
    await clearSession();
    return Response.json(
      { ok: false, code: "SESSION_EXPIRED", message: "Votre session a expiré. Reconnectez-vous." },
      { status: 401 },
    );
  }
  return Response.json({ ok: true, context });
}

export async function POST(request: Request, { params }: RouteContext) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ message: "Origine de requête invalide." }, { status: 403 });
  }
  const { action } = await params;
  if (action === "logout") return logout();
  if (action === "password") {
    const session = await getSession();
    if (!session) return Response.json({ message: "Session expirée." }, { status: 401 });
    const body = await request.json();
    const parsed = authSchemas.password.safeParse(body);
    if (!parsed.success) return Response.json({ message: "Vérifiez les champs saisis.", errors: parsed.error.flatten().fieldErrors }, { status: 422 });
    const passwordEndpoint = session.kind === "staff"
      ? "/password"
      : session.kind === "parent"
        ? "/parent/password"
        : authConfig.api.changePassword;
    const response = await laravel(passwordEndpoint, { method: "PUT", body: parsed.data, token: session.token, school: session.school });
    if (response.status >= 200 && response.status < 300) {
      session.mustChangePassword = false;
      await saveSession(session);
    }
    return response.status >= 200 && response.status < 300
      ? Response.json({ ok: true, message: response.data.message, redirect: authConfig.pages.home })
      : backendBaseError(response);
  }
  if (action === "login") {
    const parsed = authSchemas.login.safeParse(await request.json());
    if (!parsed.success) return Response.json({ ok: false, message: "Vérifiez les champs saisis.", errors: parsed.error.flatten().fieldErrors }, { status: 422 });
    try { return await login(parsed.data as Record<string, unknown>); }
    catch { return Response.json({ ok: false, message: "Connexion impossible. Vérifiez l’API et votre réseau." }, { status: 502 }); }
  }
  const endpoint = endpointByAction[action];
  const schema = authSchemas[action as keyof typeof authSchemas];
  if (!endpoint || !schema) return Response.json({ message: "Action inconnue." }, { status: 404 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ ok: false, message: "Vérifiez les champs saisis.", errors: parsed.error.flatten().fieldErrors }, { status: 422 });
  try {
    const response = await laravel(endpoint, { method: "POST", body: parsed.data });
    if (response.status < 200 || response.status >= 300) return backendBaseError(response);
    const message = response.data?.message ?? response.data?.status ?? "Demande traitée.";
    const registerEmail = (parsed.data as Record<string, unknown>).email;
    const redirect = action === "register" ? `${authConfig.pages.verifyEmail}?email=${encodeURIComponent(String(registerEmail ?? ""))}`
      : action === "reset" || action === "verify" ? authConfig.pages.login : undefined;
    return Response.json({ ok: true, message, ...(redirect ? { redirect } : {}) });
  } catch {
    return Response.json({ ok: false, message: "API inaccessible. Réessayez dans un instant." }, { status: 502 });
  }
}
