import { academicDisplayLabels } from "@/src/modules/Academics";
import { attendanceDisplayLabels } from "@/src/modules/Attendance";
import { classDisplayLabels } from "@/src/modules/Classes";
import { enrollmentDisplayLabels } from "@/src/modules/Enrollments";
import { financeDisplayLabels } from "@/src/modules/Finance";
import { gradeDisplayLabels } from "@/src/modules/Grades";
import { homeworkDisplayLabels } from "@/src/modules/Homework";
import { subjectDisplayLabels } from "@/src/modules/Subjects";
import { timetableDisplayLabels } from "@/src/modules/Timetables";

const displayLabelsByModule: Record<string, Record<string, string>> = {
  "academic-years": academicDisplayLabels,
  "school-levels": academicDisplayLabels,
  staff: { active: "En activité", on_leave: "En congé", left: "Parti" },
  attendance: attendanceDisplayLabels,
  enrollments: enrollmentDisplayLabels,
  fees: financeDisplayLabels,
  payments: financeDisplayLabels,
  "finance-report": financeDisplayLabels,
  grades: gradeDisplayLabels,
  evaluations: gradeDisplayLabels,
  bulletins: gradeDisplayLabels,
  homework: homeworkDisplayLabels,
  classes: classDisplayLabels,
  subjects: subjectDisplayLabels,
  timetables: timetableDisplayLabels,
};

const sharedLabels: Record<string, string> = {
  active: "Actif", inactive: "Inactif", archived: "Archivé", draft: "Brouillon", published: "Publié",
  generated: "Généré", validated: "Validé", suspended: "Suspendu", completed: "Terminé", transferred: "Transféré",
  withdrawn: "Retiré", rejected: "Rejeté", approved: "Approuvé", female: "Féminin", male: "Masculin",
  undisclosed: "Non renseigné", registration: "Inscription", tuition: "Scolarité", trimester: "Trimestre",
  semester: "Semestre", custom: "Personnalisé", all: "Tout le monde", parents: "Parents", students: "Élèves",
  staff: "Personnel", internal: "Dans l’application", pdf: "PDF", xlsx: "Excel",
  father: "Père", mother: "Mère", guardian: "Tuteur",
};

export function frenchFeatureValue(value: string, moduleKey?: string): string {
  const normalized = value.toLowerCase();
  return displayLabelsByModule[moduleKey ?? ""]?.[normalized] ?? sharedLabels[normalized] ?? value;
}
