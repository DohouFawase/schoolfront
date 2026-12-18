import "server-only";
import { authConfig } from "./auth.config";
import { laravel } from "../API/client";
import { getSession, saveSession, clearSession, type Session } from "./session";
import type { AccountKind, AuthContext } from "./auth.types";

type JsonRecord = Record<string, unknown>;

const record = (value: unknown): JsonRecord =>
  value && typeof value === "object" ? (value as JsonRecord) : {};
const text = (value: unknown): string =>
  typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : "";

function safeContext(
  payload: unknown,
  kind: AccountKind,
  tenant: AuthContext["tenant"] = null,
): AuthContext {
  const data = record(payload);
  const user = record(data.user);
  return {
    kind,
    user: {
      id:
        typeof user.id === "string" || typeof user.id === "number"
          ? user.id
          : "",
      name: text(user.name),
      email: typeof user.email === "string" ? user.email : null,
      mustChangePassword: Boolean(user.must_change_password),
    },
    roles: Array.isArray(data.roles)
      ? data.roles.filter((role): role is string => typeof role === "string")
      : [],
    permissions: Array.isArray(data.permissions)
      ? data.permissions.filter(
          (permission): permission is string => typeof permission === "string",
        )
      : [],
    tenant,
  };
}

function apiError(response: { status: number; data: unknown }) {
  const data = record(response.data);
  return Response.json(
    {
      message:
        typeof data.message === "string"
          ? data.message
          : "La requête a échoué.",
      code: typeof data.code === "string" ? data.code : undefined,
      errors: record(data.errors),
    },
    { status: response.status },
  );
}

function sessionExpiry(kind: AccountKind, data: JsonRecord): number {
  if (typeof data.expires_at === "string") {
    const parsed = Date.parse(data.expires_at);
    if (Number.isFinite(parsed)) return parsed;
  }
  const seconds =
    typeof data.expires_in === "number"
      ? data.expires_in
      : kind === "staff"
        ? 60 * 60
        : 60 * 60 * 24 * 7;
  return Date.now() + seconds * 1000;
}

export async function login(body: JsonRecord): Promise<Response> {
  const kind = body.kind as AccountKind;
  const school = typeof body.school === "string" ? body.school : undefined;
  const credentialBody =
    kind === "staff"
      ? { email: body.identifier, password: body.password }
      : {
          identifier: body.identifier,
          password: body.password,
          device_name: `${kind}-portal`,
        };
  const route = authConfig.api[kind].login;
  const response = await laravel(route, {
    method: "POST",
    body: credentialBody,
    school,
  });
  if (response.status < 200 || response.status >= 300)
    return apiError(response);

  const tokenPayload = record(response.data);
  const token = text(tokenPayload.access_token);
  if (!token)
    return Response.json(
      { message: "Le serveur n’a pas fourni de jeton de session." },
      { status: 502 },
    );

  let accessResponse;
  let tenant: AuthContext["tenant"] = null;
  let schoolId: string | number | undefined;
  if (kind === "staff") {
    const schoolsResponse = await laravel("/schools", { token });
    const listed = Array.isArray(schoolsResponse.data)
      ? schoolsResponse.data
      : record(schoolsResponse.data).data;
    const firstSchool = Array.isArray(listed) ? record(listed[0]) : {};
    if (
      schoolsResponse.status >= 200 &&
      schoolsResponse.status < 300 &&
      firstSchool.id !== undefined
    ) {
      schoolId = firstSchool.id as string | number;
      tenant = {
        id: schoolId,
        name: text(firstSchool.name),
        slug: text(firstSchool.slug),
        logo_url: typeof firstSchool.logo_url === "string" ? firstSchool.logo_url : null,
      };
      accessResponse = await laravel(
        `/schools/${encodeURIComponent(String(schoolId))}/access`,
        { token },
      );
    } else {
      accessResponse = await laravel("/me/access", { token });
    }
  } else {
    tenant = { id: school ?? "", name: school ?? "", slug: school ?? "" };
    accessResponse = await laravel(
      kind === "student" ? "/student/access" : "/parent/access",
      { token, school },
    );
  }
  if (accessResponse.status < 200 || accessResponse.status >= 300) {
    await laravel(authConfig.api[kind].logout, {
      method: "POST",
      token,
      school,
    });
    return apiError(accessResponse);
  }

  const accessPayload = record(accessResponse.data);
  const userPayload = record(accessPayload.user);
  const context = safeContext(accessPayload, kind, tenant);
  if (typeof tokenPayload.must_change_password === "boolean") {
    context.user.mustChangePassword = tokenPayload.must_change_password;
  } else if (typeof userPayload.must_change_password === "boolean") {
    context.user.mustChangePassword = userPayload.must_change_password;
  }

  const session: Session = {
    token,
    kind,
    expiresAt: sessionExpiry(kind, tokenPayload),
    mustChangePassword: context.user.mustChangePassword,
    ...(school ? { school } : {}),
    ...(schoolId !== undefined ? { schoolId } : {}),
    ...(tenant ? { tenant } : {}),
  };
  await saveSession(session);
  return Response.json({
    ok: true,
    context,
    redirect: context.user.mustChangePassword
      ? authConfig.pages.changePassword
      : authConfig.pages.home,
  });
}

export async function currentContext(): Promise<AuthContext | null> {
  const session = await getSession();
  if (!session) return null;
  const endpoint =
    session.kind === "staff"
      ? session.schoolId
        ? `/schools/${encodeURIComponent(String(session.schoolId))}/access`
        : "/me/access"
      : session.kind === "student"
        ? "/student/access"
        : "/parent/access";
  let response = await laravel(endpoint, {
    token: session.token,
    school: session.school,
  });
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
      response = await laravel(endpoint, { token: session.token });
    }
  }
  if (response.status < 200 || response.status >= 300) {
    await clearSession();
    return null;
  }
  const context = safeContext(
    response.data,
    session.kind,
    session.tenant ?? null,
  );
  return context;
}

export async function logout(): Promise<Response> {
  const session = await getSession();
  try {
    if (session)
      await laravel(authConfig.api[session.kind].logout, {
        method: "POST",
        token: session.token,
        school: session.school,
      });
  } catch {
    // La révocation locale doit réussir même si l'API est temporairement indisponible.
  } finally {
    await clearSession();
  }
  return Response.json({ ok: true });
}

export function backendBaseError(response: {
  status: number;
  data: unknown;
}): Response {
  return apiError(response);
}

export async function sessionForBackend(): Promise<Session | null> {
  return getSession();
}
