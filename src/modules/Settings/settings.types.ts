import type { AccountKind } from "@/src/core/Auth/auth.types";

export type AccountSettingsKind = Extract<AccountKind, "staff" | "student" | "parent">;

export interface SchoolAccessSettings {
  student_identifier_login_enabled: boolean;
  student_email_login_enabled: boolean;
  student_accounts_enabled: boolean;
  temporary_password_change_required: boolean;
  homework_submissions_enabled: boolean;
}

export interface ParentAccountProfile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  profession: string | null;
}

export type NotificationCategory = "attendance" | "grades" | "homework" | "finance" | "announcements";
export type NotificationChannel = "internal" | "email";

export interface NotificationPreference {
  notification_type: NotificationCategory;
  channels: NotificationChannel[];
}

export interface NotificationPreferencesResponse {
  supported_channels: NotificationChannel[];
  preferences: NotificationPreference[];
}

export function notificationSettingsPath(kind: AccountSettingsKind, schoolId?: string | number): string {
  if (kind === "parent") return "/api/backend/parent/notification-preferences";
  if (kind === "student") return "/api/backend/student/notification-preferences";
  if (!schoolId) throw new Error("Aucun établissement actif n’est sélectionné.");
  return `/api/backend/schools/${encodeURIComponent(String(schoolId))}/notification-preferences`;
}
