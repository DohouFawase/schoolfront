import { schoolApi } from "@/src/core/API/school-api";
import type { SchoolGradeSettings } from "./grade-settings.types";

export function getGradeSettings(schoolId: string | number): Promise<SchoolGradeSettings> {
  return schoolApi.get(schoolId, "grade-settings");
}

export function saveGradeSettings(schoolId: string | number, settings: SchoolGradeSettings): Promise<SchoolGradeSettings> {
  return schoolApi.patch(schoolId, "grade-settings", settings);
}
