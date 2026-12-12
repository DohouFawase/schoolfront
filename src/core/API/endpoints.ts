export const apiEndpoints = {
  auth: { me: "/api/auth/me", login: "/api/auth/login", logout: "/api/auth/logout" },
  backend: (path: string) => `/api/backend/${path.replace(/^\/+/, "")}`,
} as const;
