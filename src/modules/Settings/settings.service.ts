import { portalApi, schoolApi } from "@/src/core/API/school-api";
import { apiRequest } from "@/src/core/API/interceptors";
import type {
  AccountSettingsKind,
  NotificationCategory,
  NotificationPreferencesResponse,
  ParentAccountProfile,
  SchoolAccessSettings,
} from "./settings.types";

export interface AcademicYearOption {
  id: string;
  name: string;
  status: string;
}

export interface SchoolProfile {
  id: string;
  name: string;
  slug: string;
  status: string;
  school_type: string | null;
  logo_url: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: { line: string | null; city: string | null; commune: string | null; department: string | null; country: string | null };
  director: { name: string | null; phone: string | null; email: string | null };
  promoter: { name: string | null; phone: string | null; email: string | null };
}

export type SchoolProfileInput = Omit<SchoolProfile, "id" | "status" | "logo_url" | "address" | "director" | "promoter"> & {
  address_line: string;
  city: string;
  commune: string;
  department: string;
  country: string;
  director_name: string;
  director_phone: string;
  director_email: string;
  promoter_name: string;
  promoter_phone: string;
  promoter_email: string;
};

export async function getSchoolProfile(schoolId: string | number): Promise<SchoolProfile> {
  return schoolApi.get(schoolId, "");
}

export async function saveSchoolProfile(schoolId: string | number, profile: SchoolProfileInput, logo?: File | null): Promise<SchoolProfile> {
  if (logo) {
    const form = new FormData();
    form.set("_method", "PATCH");
    Object.entries(profile).forEach(([key, value]) => form.set(key, value ?? ""));
    form.set("logo", logo);
    return schoolApi.post<SchoolProfile>(schoolId, "", form);
  }
  return schoolApi.patch(schoolId, "", profile);
}
export interface AcademicPeriodOption {
  id: string;
  name: string;
  annual_weight: number | string | null;
}
export interface AcademicYearRules {
  id: string;
  grading_rules: Record<string, unknown> | null;
  rounding_rules: Record<string, unknown> | null;
  promotion_rules: Record<string, unknown> | null;
}
export interface ParentChildAccessLink {
  id: string;
  student_id: string;
  student_name: string;
  parent_name: string | null;
  parent_email: string | null;
  relationship_type: string;
  status: string;
  permissions: Record<string, boolean>;
}

export async function getSchoolAccessSettings(
  schoolId: string | number,
): Promise<SchoolAccessSettings> {
  return schoolApi.get(schoolId, "auth-settings");
}

export async function saveSchoolAccessSettings(
  schoolId: string | number,
  settings: SchoolAccessSettings,
): Promise<SchoolAccessSettings> {
  return schoolApi.patch(schoolId, "auth-settings", settings);
}

export async function getParentProfile(): Promise<ParentAccountProfile> {
  return portalApi.get("parent", "profile");
}

export async function saveParentProfile(
  profile: Pick<
    ParentAccountProfile,
    "name" | "phone" | "address" | "profession"
  >,
): Promise<ParentAccountProfile> {
  return portalApi.patch("parent", "profile", profile);
}

export interface StudentAccountProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  address: string | null;
  birth_place: string | null;
}

export async function getStudentAccountProfile(): Promise<StudentAccountProfile> {
  const response = await portalApi.get<StudentAccountProfile | { data: StudentAccountProfile & { account?: { email?: string | null } } }>("student", "profile");
  const student = ("data" in response ? response.data : response) as StudentAccountProfile & { account?: { email?: string | null } };
  return { ...student, email: student.email ?? student.account?.email ?? null };
}

export async function saveStudentAccountProfile(profile: Pick<StudentAccountProfile, "first_name" | "last_name" | "address" | "birth_place">): Promise<StudentAccountProfile> {
  const response = await portalApi.patch<StudentAccountProfile | { data: StudentAccountProfile & { account?: { email?: string | null } } }>("student", "profile", profile);
  const student = ("data" in response ? response.data : response) as StudentAccountProfile & { account?: { email?: string | null } };
  return { ...student, email: student.email ?? student.account?.email ?? null };
}

export async function saveOwnUserProfile(name: string): Promise<{ name: string; email: string | null }> {
  const response = await apiRequest<{ name?: string; email?: string | null; data?: { name: string; email: string | null } }>("me/profile", { method: "PATCH", body: { name } });
  const user = response.data ?? response;
  return { name: user.name ?? name, email: user.email ?? null };
}

export interface StaffAccountProfile {
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export async function getStaffAccountProfile(schoolId: string | number): Promise<StaffAccountProfile> {
  return schoolApi.get(schoolId, "me/profile");
}

export async function saveStaffAccountProfile(schoolId: string | number, profile: StaffAccountProfile): Promise<StaffAccountProfile> {
  return schoolApi.patch(schoolId, "me/profile", profile);
}

export async function changeParentPassword(values: {
  current_password: string;
  password: string;
  password_confirmation: string;
}): Promise<void> {
  await portalApi.put("parent", "password", values);
}

export async function getNotificationPreferences(
  kind: AccountSettingsKind,
  schoolId?: string | number,
): Promise<NotificationPreferencesResponse> {
  if (kind === "staff") {
    if (!schoolId)
      throw new Error("Aucun établissement actif n’est sélectionné.");
    return schoolApi.get(schoolId, "notification-preferences");
  }
  return portalApi.get(kind, "notification-preferences");
}

export async function saveNotificationPreference(
  kind: AccountSettingsKind,
  category: NotificationCategory,
  channels: string[],
  schoolId?: string | number,
): Promise<void> {
  if (kind === "staff") {
    if (!schoolId)
      throw new Error("Aucun établissement actif n’est sélectionné.");
    await schoolApi.put(
      schoolId,
      `notification-preferences/${encodeURIComponent(category)}`,
      { channels },
    );
    return;
  }
  await portalApi.put(
    kind,
    `notification-preferences/${encodeURIComponent(category)}`,
    { channels },
  );
}

export async function getAcademicYears(
  schoolId: string | number,
): Promise<AcademicYearOption[]> {
  return schoolApi.get(schoolId, "academic-years");
}

export async function getAcademicYearRules(
  schoolId: string | number,
  yearId: string,
): Promise<AcademicYearRules> {
  return schoolApi.get(
    schoolId,
    `academic-years/${encodeURIComponent(yearId)}/rules`,
  );
}

export async function saveAcademicYearRules(
  schoolId: string | number,
  yearId: string,
  rules: Pick<
    AcademicYearRules,
    "grading_rules" | "rounding_rules" | "promotion_rules"
  >,
): Promise<AcademicYearRules> {
  return schoolApi.patch(
    schoolId,
    `academic-years/${encodeURIComponent(yearId)}/rules`,
    rules,
  );
}

export async function getAcademicPeriods(
  schoolId: string | number,
  yearId: string,
): Promise<AcademicPeriodOption[]> {
  return schoolApi.get(
    schoolId,
    `academic-years/${encodeURIComponent(yearId)}/periods`,
  );
}

export async function getParentChildAccess(
  schoolId: string | number,
): Promise<ParentChildAccessLink[]> {
  const response = await schoolApi.get<
    ParentChildAccessLink[] | { data: ParentChildAccessLink[] }
  >(schoolId, "parent-students");
  return Array.isArray(response) ? response : response.data;
}

export async function updateParentChildAccess(
  schoolId: string | number,
  linkId: string,
  permissions: Record<string, boolean>,
): Promise<void> {
  await schoolApi.patch(
    schoolId,
    `parent-students/${encodeURIComponent(linkId)}`,
    {
      permissions,
      reason: "Mise à jour des accès parent-enfant par l’administration.",
    },
  );
}
