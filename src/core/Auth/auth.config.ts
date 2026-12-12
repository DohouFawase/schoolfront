/** Configuration de l'authentification. */
/** Configuration de l'authentification (sans secret : importable partout). */
import type { AccountKind } from "./auth.types";

export const authConfig = {
  cookieName: "sf_session",
  /** Durée du cookie, en jours. */
  sessionDays: { staff: 14, student: 7, parent: 7 } satisfies Record<AccountKind, number>,

  accounts: [
    ["staff", "Personnel"],
    ["student", "Élève"],
    ["parent", "Parent"],
  ] as [AccountKind, string][],

  /** Pages Next.js. */
  pages: {
    login: "/login",
    home: "/dashboard",
    register: "/register",
    forgotPassword: "/forgot-password",
    verifyEmail: "/verify-email",
    changePassword: "/change-password",
  },

  /** Routes Laravel, sous /api/v1. */
  api: {
    staff: { login: "/login", logout: "/logout", check: "/me" },
    student: { login: "/student/login", logout: "/student/logout", check: "/student/sessions" },
    parent: { login: "/parent/login", logout: "/parent/logout", check: "/parent/children" },
    register: "/register",
    refresh: "/refresh",
    forgot: "/password/forgot",
    reset: "/password/reset",
    verify: "/email/verify",
    resend: "/email/verification-notification",
    changePassword: "/student/password",
  },
};
