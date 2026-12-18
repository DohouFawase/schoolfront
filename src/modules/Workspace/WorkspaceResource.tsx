"use client";

import { Fragment, useMemo, useState } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { schoolApi } from "@/src/core/API/school-api";
import type { WorkspaceField, WorkspaceModule } from "./workspace.registry";
import { frenchField, readableValue } from "./display-format";
import { frenchFeatureValue } from "./feature-display";

type RecordValue = Record<string, unknown>;
type PortalCredentialResult = {
  student: { identifier: string | null; temporary_password: string } | null;
  parents: Array<{ email: string; temporary_password: string }>;
};

function unwrap(value: unknown): RecordValue[] {
  if (Array.isArray(value))
    return value.filter(
      (row): row is RecordValue => !!row && typeof row === "object",
    );
  if (!value || typeof value !== "object") return [];
  const record = value as RecordValue;
  for (const key of ["data", "items", "results"]) {
    const result = record[key];
    if (Array.isArray(result))
      return result.filter(
        (row): row is RecordValue => !!row && typeof row === "object",
      );
    if (result && typeof result === "object") {
      const nested = unwrap(result);
      if (nested.length) return nested;
    }
  }
  return [];
}

function pageInfo(value: unknown) {
  if (!value || typeof value !== "object") return { currentPage: 1, lastPage: 1, total: 0 };
  const meta = (value as RecordValue).meta;
  if (!meta || typeof meta !== "object") return { currentPage: 1, lastPage: 1, total: 0 };
  const data = meta as RecordValue;
  return {
    currentPage: Number(data.current_page ?? 1),
    lastPage: Number(data.last_page ?? 1),
    total: Number(data.total ?? 0),
  };
}

function labelFor(row: RecordValue, field: string, moduleKey: string) {
  return readableValue(row[field], (value) =>
    frenchFeatureValue(value, moduleKey),
  );
}

function relationLabel(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const relation = value as RecordValue;
  const name = [relation.first_name, relation.last_name]
    .filter(Boolean)
    .join(" ");
  if (name) return name;
  for (const key of [
    "name",
    "full_name",
    "title",
    "code",
    "email",
    "number",
    "student_identifier",
  ]) {
    const label = relation[key];
    if (typeof label === "string" || typeof label === "number")
      return String(label);
  }
  return null;
}

function displayValue(row: RecordValue, field: string, moduleKey: string) {
  if (field.endsWith("_id")) {
    const relationKeys: Record<string, string[]> = {
      school_level_id: ["school_level", "level"],
      school_series_id: ["series"],
      teacher_membership_id: ["teacher_membership", "responsible_teacher"],
      membership_id: ["membership", "teacher", "responsible_teacher"],
      user_id: ["user", "account"],
      class_id: ["school_class", "class"],
      room_id: ["room"],
      academic_period_id: ["academic_period", "period"],
      evaluation_id: ["evaluation", "exam"],
      homework_id: ["homework", "assignment"],
      fee_id: ["fee"],
    };
    for (const key of relationKeys[field] ?? [field.slice(0, -3)]) {
      const label = relationLabel(row[key]);
      if (label) return label;
    }
    return "—";
  }
  const relation = relationLabel(row[field]);
  if (relation) return relation;
  return labelFor(row, field, moduleKey);
}

const relationSources: Record<
  string,
  NonNullable<WorkspaceField["optionSource"]>
> = {
  student_id: "students",
  academic_year_id: "academic-years",
  school_class_id: "school-classes",
  class_id: "school-classes",
  from_school_class_id: "school-classes",
  to_school_class_id: "school-classes",
  school_level_id: "school-levels",
  school_series_id: "series",
  room_id: "rooms",
  subject_id: "subjects",
  enrollment_id: "enrollments",
  fee_category_id: "fee-categories",
  fee_id: "fees",
  homework_id: "homework",
  evaluation_id: "exams",
  academic_period_id: "periods",
  teacher_membership_id: "memberships",
  membership_id: "memberships",
  user_id: "accounts",
  uploaded_by_user_id: "accounts",
  cancelled_by_user_id: "accounts",
};

function optionId(
  source: NonNullable<WorkspaceField["optionSource"]>,
  row: RecordValue,
) {
  if (source === "accounts") {
    const user =
      row.user && typeof row.user === "object"
        ? (row.user as RecordValue)
        : null;
    return user?.id;
  }
  return row.id;
}

function optionText(
  source: NonNullable<WorkspaceField["optionSource"]>,
  row: RecordValue,
): string {
  const user =
    row.user && typeof row.user === "object" ? (row.user as RecordValue) : null;
  const student =
    row.student && typeof row.student === "object"
      ? (row.student as RecordValue)
      : null;
  const levelValue = row.school_level ?? row.level;
  const level =
    levelValue && typeof levelValue === "object"
      ? (levelValue as RecordValue)
      : null;
  switch (source) {
    case "periods":
      return String(row.name ?? row.label ?? "Période scolaire");
    case "exams":
      return String(row.title ?? row.name ?? row.subject ?? "Évaluation");
    case "fees":
      return String(row.name ?? row.title ?? "Frais scolaire");
    case "homework":
      return String(row.title ?? row.name ?? "Devoir");
    case "students":
      return (
        [row.first_name, row.last_name].filter(Boolean).join(" ") +
        (row.school_identifier
          ? ` · ${String(row.school_identifier)}`
          : row.account &&
              typeof row.account === "object" &&
              (row.account as RecordValue).email
            ? ` · ${String((row.account as RecordValue).email)}`
            : "")
      );
    case "academic-years":
      return `${String(row.name ?? "Année scolaire")} · ${frenchFeatureValue(String(row.status ?? ""), "academic-years")}`.trim();
    case "school-classes":
      return `${String(row.name ?? "Classe")}${level?.name ? ` · ${String(level.name)}` : typeof row.level === "string" ? ` · ${row.level}` : ""}`;
    case "school-levels":
      return `${String(row.name ?? "Niveau")}${row.cycle ? ` · ${String(row.cycle)}` : ""}`;
    case "series":
      return `${String(row.name ?? "Série")}${row.school_level && typeof row.school_level === "object" ? ` · ${String((row.school_level as RecordValue).name ?? "")}` : ""}`;
    case "rooms":
      return `${String(row.name ?? "Salle")}${row.building ? ` · ${String(row.building)}` : ""}`;
    case "subjects":
      return `${String(row.name ?? "Matière")}${row.code ? ` · ${String(row.code)}` : ""}`;
    case "enrollments":
      return `${student ? `${String(student.first_name ?? "")} ${String(student.last_name ?? "")}`.trim() : String(row.enrollment_number ?? "Inscription")}${row.academic_year ? ` · ${String(row.academic_year)}` : ""}${row.school_class ? ` · ${String(row.school_class)}` : ""}`;
    case "fee-categories":
      return String(row.name ?? "Catégorie de frais");
    case "memberships":
    case "accounts":
      return `${String(user?.name ?? "Compte membre")}${user?.email ? ` · ${String(user.email)}` : ""}`;
  }
}

function optionPath(source: NonNullable<WorkspaceField["optionSource"]>) {
  return {
    periods: "periods",
    exams: "exams",
    fees: "fees",
    homework: "homework",
    students: "students",
    "academic-years": "academic-years",
    "school-classes": "classes",
    "school-levels": "levels",
    series: "series",
    rooms: "rooms",
    subjects: "subjects",
    enrollments: "enrollments",
    "fee-categories": "fee-categories",
    memberships: "memberships",
    accounts: "memberships",
  }[source];
}

function initialFieldValue(field: WorkspaceField, initial?: RecordValue) {
  const direct = initial?.[field.key];
  if (direct !== undefined && direct !== null && typeof direct !== "object")
    return direct;
  const nestedKeys: Record<string, string[]> = {
    school_level_id: ["level", "id"],
    school_series_id: ["series", "id"],
    teacher_membership_id: ["responsible_teacher", "membership_id"],
    room_id: ["room", "id"],
    school_class_id: ["school_class", "id"],
    registration_fee_amount: ["registration_fee", "amount"],
    registration_fee_status: ["registration_fee", "status"],
  };
  let value: unknown = initial;
  for (const key of nestedKeys[field.key] ?? []) {
    if (!value || typeof value !== "object") return "";
    value = (value as RecordValue)[key];
  }
  return value ?? (field.type === "checkbox" ? false : "");
}

function FieldInput({
  field,
  value,
  onChange,
  remoteOptions,
  optionsLoading,
  optionsError,
  required,
}: {
  field: WorkspaceField;
  value: unknown;
  onChange: (value: unknown) => void;
  remoteOptions?: { label: string; value: string }[];
  optionsLoading?: boolean;
  optionsError?: string;
  required: boolean;
}) {
  const common = {
    id: field.key,
    required,
    className:
      "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500",
  };
  if (field.type === "textarea" || field.type === "json")
    return (
      <textarea
        {...common}
        rows={3}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  if (field.type === "select")
    return (
      <select
        {...common}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
      >
        {field.required ? (
          <option value="">Choisir une option…</option>
        ) : (
          <option value="">Aucune sélection</option>
        )}
        {optionsLoading && (
          <option value="" disabled>
            Chargement des choix…
          </option>
        )}
        {optionsError && (
          <option value="" disabled>
            Liste indisponible
          </option>
        )}
        {(field.optionSource ? remoteOptions : field.options)?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  if (field.type === "checkbox")
    return (
      <input
        id={field.key}
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-2 size-4 accent-blue-700"
      />
    );
  return (
    <input
      {...common}
      type={field.type ?? "text"}
      {...(field.type === "number"
        ? { min: field.min, max: field.max, step: 1 }
        : {})}
      value={String(value ?? "")}
      onChange={(event) =>
        onChange(
          field.type === "number"
            ? event.target.value === ""
              ? ""
              : Number(event.target.value)
            : event.target.value,
        )
      }
    />
  );
}

function ItemForm({
  fields,
  initial,
  submitLabel,
  onSubmit,
  busy,
  schoolId,
  isTeacher,
}: {
  fields: WorkspaceField[];
  initial?: RecordValue;
  submitLabel: string;
  onSubmit: (value: RecordValue) => void;
  busy: boolean;
  schoolId: string | number;
  isTeacher: boolean;
}) {
  const [values, setValues] = useState<RecordValue>(() =>
    Object.fromEntries(
      fields.map((field) => [field.key, initialFieldValue(field, initial)]),
    ),
  );
  const optionFields = fields.filter((field) => field.optionSource);
  const optionQueries = useQueries({
    queries: optionFields.map((field) => ({
      queryKey: [
        "workspace-options",
        schoolId,
        field.optionSource,
        isTeacher,
        field.dependsOn
          ? values[field.dependsOn] || initial?.[field.dependsOn] || "active"
          : "all",
      ],
      queryFn: async () => {
        const source = field.optionSource!;
        if (source === "subjects" && isTeacher) {
          const classId = String(
            (field.dependsOn && values[field.dependsOn]) || "",
          );
          if (!classId) return [];

          const [subjects, assignments] = await Promise.all([
            schoolApi
              .get<unknown>(schoolId, "subjects")
              .then(unwrap),
            schoolApi
              .get<unknown>(schoolId, "teacher/assignments")
              .then(unwrap),
          ]);
          const assignedSubjectIds = new Set(
            assignments
              .filter((assignment) => {
                const assignedClass = assignment.class as
                  | RecordValue
                  | undefined;
                return (
                  assignment.status === "active" &&
                  String(assignedClass?.id ?? "") === classId
                );
              })
              .map((assignment) => {
                const subject = assignment.subject as RecordValue | undefined;
                return subject?.id === undefined ? "" : String(subject.id);
              })
              .filter(Boolean),
          );
          return subjects.filter((subject) =>
            assignedSubjectIds.has(String(subject.id)),
          );
        }
        if (source === "school-classes") {
          let yearId = field.dependsOn
            ? String(values[field.dependsOn] || initial?.[field.dependsOn] || "")
            : "";
          if (!yearId) {
            const years = unwrap(
              await schoolApi.get<unknown>(schoolId, "academic-years"),
            );
            const active =
              years.find((year) => year.status === "active") ?? years[0];
            yearId = String(active?.id ?? "");
          }
          if (!yearId) return [];
          const classes = unwrap(
            await schoolApi.get<unknown>(schoolId, "classes", {
              academic_year_id: yearId,
            }),
          );
          if (!isTeacher) return classes;

          const assignments = unwrap(
            await schoolApi.get<unknown>(schoolId, "teacher/assignments"),
          );
          const assignedClassIds = new Set(
            assignments
              .filter((assignment) => assignment.status === "active")
              .map((assignment) => {
                const assignedClass = assignment.class as RecordValue | undefined;
                return assignedClass?.id === undefined
                  ? ""
                  : String(assignedClass.id);
              })
              .filter(Boolean),
          );
          return classes.filter((schoolClass) =>
            assignedClassIds.has(String(schoolClass.id)),
          );
        }
        const query = ["students", "enrollments"].includes(source)
          ? { per_page: 100 }
          : undefined;
        return unwrap(
          await schoolApi.get<unknown>(schoolId, optionPath(source), query),
        );
      },
      enabled: Boolean(schoolId),
      staleTime: 60_000,
    })),
  });
  const academicYearFieldIndex = optionFields.findIndex(
    (field) => field.optionSource === "academic-years",
  );
  const academicYears = optionQueries[academicYearFieldIndex]?.data ?? [];
  const activeAcademicYearId = String(
    academicYears.find((year) => year.status === "active")?.id ?? "",
  );
  function fieldValue(field: WorkspaceField): unknown {
    if (field.key === "academic_year_id" && !values[field.key]) {
      return activeAcademicYearId;
    }
    return values[field.key];
  }
  const choices = new Map(
    optionFields.map((field, index) => {
      const result = optionQueries[index];
      const options = (result?.data ?? [])
        .filter(
          (row) => {
            if (field.optionSource === "memberships" && row.status !== "active") return false;
            if (field.optionSource === "series" && field.dependsOn && values[field.dependsOn]) {
              return String(row.school_level_id) === String(values[field.dependsOn]);
            }
            return true;
          },
        )
        .flatMap((row) => {
          const account =
            row.user && typeof row.user === "object"
              ? (row.user as RecordValue)
              : null;
          const id = field.optionSource === "accounts" ? account?.id : row.id;
          if (typeof id !== "string" && typeof id !== "number") return [];
          return [
            { value: String(id), label: optionText(field.optionSource!, row) },
          ];
        });
      return [
        field.key,
        {
          options,
          loading: result?.isPending ?? true,
          error: result?.isError
            ? "Impossible de charger cette liste. Vérifiez vos droits d’accès."
            : "",
        },
      ] as const;
    }),
  );
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          const body = Object.fromEntries(
            fields.map((field) => {
              const value = fieldValue(field);
              return [
                field.key,
                field.type === "json" && value
                  ? JSON.parse(String(value))
                  : value,
              ];
            }),
          );
          onSubmit(body);
        } catch {
          window.alert("Le champ JSON doit contenir une valeur JSON valide.");
        }
      }}
    >
      {fields.map((field) => {
        const isRequired = Boolean(field.required || (
          field.requiredWhen !== undefined &&
          String(values[field.requiredWhen.field] ?? "") === field.requiredWhen.equals
        ));
        return (
          <label
          key={field.key}
          htmlFor={field.key}
          className={`text-sm font-medium text-slate-700 ${field.type === "textarea" ? "sm:col-span-2" : ""}`}
        >
          {field.label}
          {isRequired && <span className="text-red-600"> *</span>}
          <FieldInput
            field={field}
            value={fieldValue(field)}
            remoteOptions={choices.get(field.key)?.options}
            optionsLoading={choices.get(field.key)?.loading}
            optionsError={choices.get(field.key)?.error}
            required={isRequired}
            onChange={(value) => setValues((current) => ({
              ...current,
              [field.key]: value,
              ...(field.key === "school_level_id" ? { school_series_id: "" } : {}),
              ...(field.key === "school_class_id" ? { subject_id: "" } : {}),
            }))}
          />
          {field.hint && (
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {field.hint}
            </span>
          )}
          {choices.get(field.key)?.error && (
            <span className="mt-1 block text-xs font-normal text-amber-700">
              La liste ne peut pas être chargée avec les permissions actuelles.
            </span>
          )}
          </label>
        );
      })}
      <div className="sm:col-span-2">
        <button
          disabled={busy}
          className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
        >
          {busy ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function recordId(row: RecordValue): string | number | null {
  for (const key of [
    "id",
    "uuid",
    "student_id",
    "teacher_profile_id",
    "parent_profile_id",
  ]) {
    const value = row[key];
    if (typeof value === "string" || typeof value === "number") return value;
  }
  return null;
}

export function WorkspaceResource({ module }: { module: WorkspaceModule }) {
  const { can, hasRole } = usePermission();
  const isTeacher = hasRole("Teacher");
  const tenant = useAppSelector((state) => state.tenant.active);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<RecordValue | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [portalCredentials, setPortalCredentials] = useState<PortalCredentialResult | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentYearSelection, setStudentYearSelection] = useState("default");
  const [studentClassId, setStudentClassId] = useState("");
  const [studentStatus, setStudentStatus] = useState("active");
  const [studentPage, setStudentPage] = useState(1);
  const [classCycleFilter, setClassCycleFilter] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<RecordValue | null>(null);
  const [selectedClass, setSelectedClass] = useState<RecordValue | null>(null);
  const studentYearsQuery = useQuery({
    queryKey: ["workspace-student-years", tenant?.id],
    enabled: Boolean(tenant?.id) && module.key === "students",
    staleTime: 60_000,
    queryFn: async () => unwrap(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
  });
  const studentYears = studentYearsQuery.data ?? [];
  const activeStudentYear = studentYears.find((year) => year.status === "active") ?? studentYears[0];
  const activeStudentYearId = activeStudentYear?.id ? String(activeStudentYear.id) : "";
  const effectiveStudentYearId = studentYearSelection === "default"
    ? (studentStatus === "archive" ? "" : activeStudentYearId)
    : studentYearSelection === "all" ? "" : studentYearSelection;
  const studentClassesQuery = useQuery({
    queryKey: ["workspace-student-classes", tenant?.id, effectiveStudentYearId, isTeacher],
    enabled: Boolean(tenant?.id) && module.key === "students" && Boolean(effectiveStudentYearId),
    staleTime: 60_000,
    queryFn: async () => {
      const classes = unwrap(await schoolApi.get<unknown>(tenant!.id, "classes", {
        academic_year_id: effectiveStudentYearId,
      }));
      if (!isTeacher) return classes;

      const assignments = unwrap(await schoolApi.get<unknown>(tenant!.id, "teacher/assignments"));
      const assignedClassIds = new Set(
        assignments
        .filter((assignment) => assignment.status === "active")
          .map((assignment) => {
            const assignedClass = assignment.class as RecordValue | undefined;
            return assignedClass?.id === undefined ? "" : String(assignedClass.id);
          })
          .filter(Boolean),
      );
      return classes.filter((schoolClass) => assignedClassIds.has(String(schoolClass.id)));
    },
  });
  const studentQuery = module.key === "students" ? {
    per_page: 100,
    page: studentPage,
    ...(studentSearch.trim() ? { search: studentSearch.trim() } : {}),
    ...(effectiveStudentYearId ? { academic_year_id: effectiveStudentYearId } : {}),
    ...(studentClassId ? { class_id: studentClassId } : {}),
    ...(studentStatus !== "all" ? { status: studentStatus } : {}),
  } : undefined;
  const studentDetailsQuery = useQuery({
    queryKey: ["workspace-student-details", tenant?.id, recordId(selectedStudent ?? {})],
    enabled: Boolean(tenant?.id) && ["students", "enrollments"].includes(module.key) && recordId(selectedStudent ?? {}) !== null,
    queryFn: async () => {
      const studentId = String(recordId(selectedStudent!)!);
      const [details, history, documents] = await Promise.all([
        schoolApi.get<unknown>(tenant!.id, `students/${encodeURIComponent(studentId)}`),
        schoolApi.get<unknown>(tenant!.id, `students/${encodeURIComponent(studentId)}/history`),
        schoolApi.get<unknown>(tenant!.id, `students/${encodeURIComponent(studentId)}/documents`),
      ]);
      return { details: details as RecordValue, history: unwrap(history), documents: unwrap(documents) };
    },
  });
  const classRosterQuery = useQuery({
    queryKey: ["workspace-class-students", tenant?.id, selectedClass?.id],
    enabled: Boolean(tenant?.id) && module.key === "classes" && Boolean(selectedClass?.id),
    queryFn: () => schoolApi.get<unknown>(
      tenant!.id,
      `classes/${encodeURIComponent(String(selectedClass!.id))}/students`,
    ).then(unwrap),
  });
  const query = useQuery({
    queryKey: ["workspace", tenant?.id, module.key, studentQuery, isTeacher],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      if (module.query !== "academic-year")
        return schoolApi.get<unknown>(tenant!.id, module.endpoint, studentQuery);
      const years = unwrap(
        await schoolApi.get<unknown>(tenant!.id, "academic-years"),
      );
      const active =
        years.find(
          (item) => item.is_active === true || item.status === "active",
        ) ?? years[0];
      if (!active?.id) return [];
      const classesResponse = await schoolApi.get<unknown>(tenant!.id, module.endpoint, {
        academic_year_id: String(active.id),
      });
      const classes = unwrap(classesResponse);
      if (module.key !== "classes" || !isTeacher) return classesResponse;

      const assignments = unwrap(await schoolApi.get<unknown>(tenant!.id, "teacher/assignments"));
      const assignedClassIds = new Set(
        assignments
          .filter((assignment) => assignment.status === "active")
          .map((assignment) => {
            const assignedClass = assignment.class as RecordValue | undefined;
            return assignedClass?.id === undefined ? "" : String(assignedClass.id);
          })
          .filter(Boolean),
      );
      return classes.filter((schoolClass) => assignedClassIds.has(String(schoolClass.id)));
    },
  });
  const rows = useMemo(() => unwrap(query.data), [query.data]);
  const relationColumns = [
    ...new Set(
      Object.keys(rows[0] ?? {}).filter((key) => relationSources[key]),
    ),
  ];
  const relationQueries = useQueries({
    queries: relationColumns.map((column) => {
      const source = relationSources[column];
      return {
        queryKey: ["workspace-table-options", tenant?.id, source],
        enabled: Boolean(tenant?.id),
        staleTime: 60_000,
        queryFn: async () => {
          if (["school-classes", "periods", "exams"].includes(source)) {
            const years = unwrap(
              await schoolApi.get<unknown>(tenant!.id, "academic-years"),
            );
            if (source === "school-classes")
              return (
                await Promise.all(
                  years
                    .filter((year) => year.id)
                    .map((year) =>
                      schoolApi.get<unknown>(tenant!.id, "classes", {
                        academic_year_id: String(year.id),
                      }),
                    ),
                )
              ).flatMap(unwrap);
            const path = source === "periods" ? "periods" : "exams";
            return (
              await Promise.all(
                years
                  .filter((year) => year.id)
                  .map((year) =>
                    schoolApi.get<unknown>(
                      tenant!.id,
                      `academic-years/${encodeURIComponent(String(year.id))}/${path}`,
                    ),
                  ),
              )
            ).flatMap(unwrap);
          }
          const params = ["students", "enrollments"].includes(source)
            ? { per_page: 100 }
            : undefined;
          return unwrap(
            await schoolApi.get<unknown>(
              tenant!.id,
              optionPath(source),
              params,
            ),
          );
        },
      };
    }),
  });
  const relationLabels = new Map(
    relationColumns.map((column, index) => {
      const source = relationSources[column];
      const labels = new Map(
        (relationQueries[index]?.data ?? []).flatMap((item) => {
          const id = optionId(source, item);
          return typeof id === "string" || typeof id === "number"
            ? [[String(id), optionText(source, item)] as const]
            : [];
        }),
      );
      return [column, labels] as const;
    }),
  );
  const create = useMutation({
    mutationFn: (body: RecordValue) =>
      schoolApi.post(tenant!.id, module.endpoint, body),
    onSuccess: (result: unknown) => {
      setError("");
      const password = result && typeof result === "object"
        ? (result as RecordValue).temporary_password
        : null;
      setTemporaryPassword(typeof password === "string" ? password : "");
      setShowForm(false);
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      });
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de l’enregistrement.",
      ),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string | number; body: RecordValue }) =>
      schoolApi.patch(
        tenant!.id,
        `${module.endpoint}/${encodeURIComponent(String(id))}`,
        body,
      ),
    onSuccess: () => {
      setError("");
      setEditing(null);
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      });
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de la mise à jour.",
      ),
  });
  const remove = useMutation({
    mutationFn: (id: string | number) => {
      const itemPath = `${module.endpoint}/${encodeURIComponent(String(id))}`;
      if (module.key === "academic-years") {
        return schoolApi.patch(tenant!.id, `${itemPath}/status`, {
          status: "closed",
        });
      }
      return schoolApi.delete(tenant!.id, itemPath);
    },
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      }),
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de la suppression.",
      ),
  });
  const enrollmentAction = useMutation({
    mutationFn: ({
      id,
      action,
      reason,
      destinationSchool,
    }: {
      id: string | number;
      action: "validate" | "reject" | "depart" | "transfer";
      reason?: string;
      destinationSchool?: string;
    }) => schoolApi.post<{ portal_credentials?: PortalCredentialResult }>(
      tenant!.id,
      `enrollments/${encodeURIComponent(String(id))}/${action}`,
      {
        ...(reason ? { reason } : {}),
        ...(destinationSchool ? { destination_school: destinationSchool } : {}),
      },
    ),
    onSuccess: (response) => {
      setError("");
      setPortalCredentials(response.portal_credentials ?? null);
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      });
    },
    onError: (cause) => setError(
      cause instanceof Error ? cause.message : "Échec du traitement de l’inscription.",
    ),
  });
  const mayCreate = Boolean(
    module.createPermission &&
    can(module.createPermission) &&
    (module.key !== "staff" || (can("roles.assign") && can("staff.manage"))) &&
    module.fields?.length,
  );
  const mayUpdate = Boolean(
    module.updatePermission &&
    can(module.updatePermission) &&
    (module.key !== "staff" || can("staff.manage")) &&
    module.updateFields?.length,
  );
  const mayDelete = Boolean(
    module.deletePermission && can(module.deletePermission),
  );
  const mayValidateEnrollment = module.key === "enrollments" && can("enrollments.validate");
  const mayRejectEnrollment = module.key === "enrollments" && can("enrollments.reject");
  const mayDepartEnrollment = module.key === "enrollments" && can("enrollments.manage");
  const mayTransferEnrollment = module.key === "enrollments" && can("enrollments.transfer");
  const mayReviewEnrollments = mayValidateEnrollment || mayRejectEnrollment || mayDepartEnrollment || mayTransferEnrollment;
  const mayViewStudentDetails = ["students", "enrollments"].includes(module.key) && can("students.view");
  const mayViewClassStudents = module.key === "classes" && can("classes.view");
  const columns = rows.length
    ? Object.keys(rows[0])
        .filter(
          (key) =>
            ![
              "id",
              "uuid",
              "school_id",
              "created_at",
              "updated_at",
              "deleted_at",
              "pivot",
            ].includes(key),
        )
    : [];
  if (module.key === "students" && columns.includes("first_name") && columns.includes("last_name")) {
    columns.splice(columns.indexOf("first_name"), 1);
    columns.splice(columns.indexOf("last_name"), 1);
    columns.unshift("last_name", "first_name");
  }
  if (module.key === "classes" && rows.length && !columns.includes("cycle")) {
    columns.unshift("cycle");
  }
  const classRows = module.key === "classes"
    ? [...rows].sort((a, b) => {
        const levelOf = (row: RecordValue) => {
          const related = row.school_level ?? row.level;
          return related && typeof related === "object" ? related as RecordValue : {};
        };
        const aLevel = levelOf(a);
        const bLevel = levelOf(b);
        const aCycle = String(aLevel.cycle ?? relationLabels.get("school_level_id")?.get(String(a.school_level_id))?.split(" · ").at(-1) ?? "");
        const bCycle = String(bLevel.cycle ?? relationLabels.get("school_level_id")?.get(String(b.school_level_id))?.split(" · ").at(-1) ?? "");
        const cycleOrder = aCycle.localeCompare(bCycle, "fr");
        if (cycleOrder) return cycleOrder;
        const aPosition = Number(aLevel.position ?? 9999);
        const bPosition = Number(bLevel.position ?? 9999);
        if (aPosition !== bPosition) return aPosition - bPosition;
        const levelOrder = String(aLevel.name ?? relationLabels.get("school_level_id")?.get(String(a.school_level_id)) ?? a.school_level_id ?? "").localeCompare(String(bLevel.name ?? relationLabels.get("school_level_id")?.get(String(b.school_level_id)) ?? b.school_level_id ?? ""), "fr");
        return levelOrder || String(a.name ?? "").localeCompare(String(b.name ?? ""), "fr");
      })
    : rows;
  const cycleForClass = (row: RecordValue) => {
    const related = row.school_level ?? row.level;
    const level = related && typeof related === "object" ? related as RecordValue : {};
    return String(level.cycle ?? relationLabels.get("school_level_id")?.get(String(row.school_level_id))?.split(" · ").at(-1) ?? "");
  };
  const cycleOptions = [...new Set(classRows.map(cycleForClass).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  const displayedClassRows = classCycleFilter
    ? classRows.filter((row) => cycleForClass(row) === classCycleFilter)
    : classRows;
  const pagination = pageInfo(query.data);
  const studentDetails = studentDetailsQuery.data?.details ?? {};
  const studentRecord = studentDetails.student && typeof studentDetails.student === "object"
    ? studentDetails.student as RecordValue
    : {};
  const studentParents = Array.isArray(studentDetails.parents)
    ? studentDetails.parents as RecordValue[]
    : [];
  const studentHistory = studentDetailsQuery.data?.history ?? [];
  const studentDocuments = studentDetailsQuery.data?.documents ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
            {tenant?.name ?? "Établissement"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            {module.label}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{module.description}</p>
        </div>
        {mayCreate && (
          <button
            onClick={() => {
              setEditing(null);
              setTemporaryPassword("");
              setShowForm((value) => !value);
            }}
            className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
          >
            {showForm ? "Fermer" : module.key === "staff" ? "Créer un compte" : "Ajouter"}
          </button>
        )}
      </header>
      {module.key === "students" && (
        <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium text-slate-700">
            Rechercher un élève
            <input
              value={studentSearch}
              onChange={(event) => {
                setStudentSearch(event.target.value);
                setStudentPage(1);
              }}
              placeholder="Nom, identifiant ou e-mail"
              className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Année scolaire
            <select
              value={studentYearSelection}
              onChange={(event) => {
                setStudentYearSelection(event.target.value);
                setStudentClassId("");
                setStudentPage(1);
              }}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="default">{studentStatus === "archive" ? "Toutes les années (archives)" : `Année active${activeStudentYear?.name ? ` · ${String(activeStudentYear.name)}` : ""}`}</option>
              <option value="all">Toutes les années</option>
              {studentYears.map((year) => (
                <option key={String(year.id)} value={String(year.id)}>
                  {String(year.name ?? "Année scolaire")}{year.status === "active" ? " · active" : year.status === "closed" ? " · clôturée" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Classe
            <select
              value={studentClassId}
              onChange={(event) => {
                setStudentClassId(event.target.value);
                setStudentPage(1);
              }}
              disabled={!effectiveStudentYearId || studentClassesQuery.isPending}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50"
            >
              <option value="">Toutes les classes</option>
              {(studentClassesQuery.data ?? []).map((schoolClass) => (
                <option key={String(schoolClass.id)} value={String(schoolClass.id)}>
                  {String(schoolClass.name ?? "Classe")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Dossiers
            <select
              value={studentStatus}
              onChange={(event) => {
                setStudentStatus(event.target.value);
                setStudentClassId("");
                setStudentPage(1);
              }}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            >
              <option value="active">Élèves actifs</option>
              <option value="pending">Inscriptions en attente</option>
              <option value="suspended">Suspendus</option>
              <option value="completed">Anciens élèves</option>
              <option value="transferred">Transférés</option>
              <option value="withdrawn">Dossiers retirés</option>
              <option value="archive">Archives et anciens dossiers</option>
              <option value="all">Tous les dossiers</option>
            </select>
          </label>
          <p className="text-xs text-slate-500 sm:col-span-2 xl:col-span-4">
            Choisissez une année et une classe pour afficher directement leur liste d’élèves. Les archives peuvent être consultées sur toutes les années.
          </p>
        </section>
      )}
      {!tenant && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Aucun établissement actif n’est sélectionné pour cette session.
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}
      {temporaryPassword && module.key === "staff" && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Compte créé. Un code de vérification a été envoyé à son adresse e-mail. Mot de passe temporaire à transmettre de façon sécurisée : <strong className="select-all">{temporaryPassword}</strong>. Il devra être changé à la première connexion.
        </div>
      )}
      {showForm && module.fields && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-900">
            {module.key === "staff" ? "Créer un compte du personnel" : "Nouvel élément"}
          </h2>
          <ItemForm
            fields={module.fields}
            schoolId={tenant!.id}
            isTeacher={isTeacher}
            submitLabel="Enregistrer"
            busy={create.isPending}
            onSubmit={(body) => create.mutate(body)}
          />
        </section>
      )}
      {editing && module.updateFields && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-900">
            Modifier l’élément
          </h2>
          <ItemForm
            key={String(recordId(editing))}
            fields={module.updateFields}
            schoolId={tenant!.id}
            isTeacher={isTeacher}
            initial={editing}
            submitLabel="Enregistrer les changements"
            busy={update.isPending}
            onSubmit={(body) => {
              const id = recordId(editing);
              if (id !== null) update.mutate({ id, body });
            }}
          />
        </section>
      )}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {query.isPending ? (
          <div className="p-8 text-sm text-slate-500">
            Chargement des données…
          </div>
        ) : query.isError ? (
          <div className="p-8">
            <p className="font-medium text-slate-900">
              Les données n’ont pas pu être chargées.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {query.error instanceof Error
                ? query.error.message
                : "Vérifiez la connexion et les permissions de votre compte."}
            </p>
            <button
              onClick={() => void query.refetch()}
              className="mt-4 text-sm font-semibold text-blue-800"
            >
              Réessayer
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-slate-800">
              Aucun élément à afficher
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Les données apparaîtront ici après leur création dans
              l’établissement.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {columns.map((column) => (
                    <th key={column} className="px-4 py-3 font-semibold">
                      {module.key === "classes" && column === "cycle" ? (
                        <div className="min-w-32">
                          <label htmlFor="class-cycle-filter">Cycle</label>
                          <select
                            id="class-cycle-filter"
                            value={classCycleFilter}
                            onChange={(event) => setClassCycleFilter(event.target.value)}
                            className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-slate-700"
                          >
                            <option value="">Tous les cycles</option>
                            {cycleOptions.map((cycle) => <option key={cycle} value={cycle}>{cycle}</option>)}
                          </select>
                        </div>
                      ) : frenchField(column)}
                    </th>
                  ))}
                  {(mayUpdate || mayDelete || mayReviewEnrollments || mayViewStudentDetails || mayViewClassStudents) && (
                    <th className="px-4 py-3">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {module.key === "classes" && displayedClassRows.length === 0 && (
                  <tr><td colSpan={columns.length + ((mayUpdate || mayDelete || mayReviewEnrollments || mayViewStudentDetails || mayViewClassStudents) ? 1 : 0)} className="px-4 py-8 text-center text-slate-500">Aucune classe pour ce cycle.</td></tr>
                )}
                {displayedClassRows.map((row, index) => {
                  const levelValue = row.school_level ?? row.level;
                  const level = levelValue && typeof levelValue === "object" ? levelValue as RecordValue : {};
                  const relatedLevelLabel = relationLabels.get("school_level_id")?.get(String(row.school_level_id));
                  const levelLabel = String(level.name ?? relatedLevelLabel?.split(" · ")[0] ?? "Niveau non renseigné");
                  const cycleLabel = String(level.cycle ?? relatedLevelLabel?.split(" · ").at(-1) ?? "Cycle non renseigné");
                  const previous = displayedClassRows[index - 1];
                  const previousLevelValue = previous?.school_level ?? previous?.level;
                  const previousLevel = previousLevelValue && typeof previousLevelValue === "object" ? previousLevelValue as RecordValue : {};
                  const previousRelatedLevelLabel = relationLabels.get("school_level_id")?.get(String(previous?.school_level_id));
                  const previousLevelLabel = String(previousLevel.name ?? previousRelatedLevelLabel?.split(" · ")[0] ?? "Niveau non renseigné");
                  const previousCycleLabel = String(previousLevel.cycle ?? previousRelatedLevelLabel?.split(" · ").at(-1) ?? "Cycle non renseigné");
                  const groupChanged = module.key === "classes" && (index === 0 || cycleLabel !== previousCycleLabel || levelLabel !== previousLevelLabel);
                  return <Fragment key={String(recordId(row) ?? index)}>
                  {groupChanged && <tr className="bg-blue-50"><th colSpan={columns.length + ((mayUpdate || mayDelete || mayReviewEnrollments || mayViewStudentDetails || mayViewClassStudents) ? 1 : 0)} className="px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-blue-900">{cycleLabel} · {levelLabel}</th></tr>}
                  <tr
                    className="text-slate-700"
                  >
                    {columns.map((column) => (
                      <td key={column} className="max-w-64 px-4 py-3 align-top">
                        <span className="line-clamp-2 break-words">
                          {module.key === "classes" && column === "cycle"
                            ? cycleForClass(row) || "—"
                            : column.endsWith("_id")
                            ? column === "school_id"
                              ? (tenant?.name ?? "—")
                              : (relationLabel(row[column.slice(0, -3)]) ??
                                relationLabels
                                  .get(column)
                                  ?.get(String(row[column])) ??
                                displayValue(row, column, module.key))
                            : displayValue(row, column, module.key)}
                        </span>
                      </td>
                    ))}
                    {(mayUpdate || mayDelete || mayReviewEnrollments || mayViewStudentDetails || mayViewClassStudents) && (
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex gap-3">
                          {mayViewClassStudents && (
                            <button
                              onClick={() => setSelectedClass(row)}
                              className="font-medium text-blue-800"
                            >
                              Voir les élèves
                            </button>
                          )}
                          {mayViewStudentDetails && (
                            module.key === "students" ? (
                            <button
                              onClick={() => setSelectedStudent(row)}
                              className="font-medium text-blue-800"
                            >
                              Dossier
                            </button>
                            ) : module.key === "enrollments" && row.status !== "pending" && row.student && typeof row.student === "object" && recordId(row.student as RecordValue) !== null ? (
                              <button
                                onClick={() => setSelectedStudent(row.student as RecordValue)}
                                className="font-medium text-blue-800"
                              >
                                Dossier élève
                              </button>
                            ) : null
                          )}
                          {row.status === "pending" && mayValidateEnrollment && (
                            <button
                              disabled={enrollmentAction.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                if (id !== null && window.confirm("Valider cette inscription ?")) {
                                  enrollmentAction.mutate({ id, action: "validate" });
                                }
                              }}
                              className="font-medium text-emerald-700 disabled:opacity-50"
                            >
                              Valider
                            </button>
                          )}
                          {row.status === "pending" && mayRejectEnrollment && (
                            <button
                              disabled={enrollmentAction.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                const reason = window.prompt("Motif du refus de l’inscription :");
                                if (id !== null && reason?.trim()) {
                                  enrollmentAction.mutate({ id, action: "reject", reason: reason.trim() });
                                }
                              }}
                              className="font-medium text-red-700 disabled:opacity-50"
                            >
                              Refuser
                            </button>
                          )}
                          {["active", "suspended"].includes(String(row.status)) && mayDepartEnrollment && (
                            <button
                              disabled={enrollmentAction.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                const reason = window.prompt("Motif de clôture de l’inscription :");
                                if (id !== null && reason?.trim()) {
                                  enrollmentAction.mutate({ id, action: "depart", reason: reason.trim() });
                                }
                              }}
                              className="font-medium text-slate-700 disabled:opacity-50"
                            >
                              Clôturer
                            </button>
                          )}
                          {["active", "suspended"].includes(String(row.status)) && mayTransferEnrollment && (
                            <button
                              disabled={enrollmentAction.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                const destinationSchool = window.prompt("Établissement de destination :");
                                if (!destinationSchool?.trim()) return;
                                const reason = window.prompt("Motif du transfert :");
                                if (id !== null && reason?.trim()) {
                                  enrollmentAction.mutate({
                                    id,
                                    action: "transfer",
                                    destinationSchool: destinationSchool.trim(),
                                    reason: reason.trim(),
                                  });
                                }
                              }}
                              className="font-medium text-blue-800 disabled:opacity-50"
                            >
                              Transférer
                            </button>
                          )}
                          {mayUpdate && module.updateFields && (
                            <button
                              onClick={() => {
                                setShowForm(false);
                                setEditing(row);
                              }}
                              className="font-medium text-blue-800"
                            >
                              Modifier
                            </button>
                          )}
                          {mayDelete && (
                            module.key !== "academic-years" || row.status !== "closed"
                          ) && (
                            <button
                              disabled={remove.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                if (
                                  id !== null &&
                                  window.confirm(
                                    module.key === "students"
                                      ? "Archiver le dossier de cet élève ?"
                                      : module.key === "academic-years"
                                        ? "Clôturer cette année scolaire ? Elle ne pourra pas être réactivée."
                                        : "Supprimer cet élément ?",
                                  )
                                )
                                  remove.mutate(id);
                              }}
                              className="font-medium text-red-700 disabled:opacity-50"
                            >
                              {module.key === "students"
                                ? "Archiver"
                                : module.key === "academic-years"
                                  ? "Clôturer"
                                  : "Supprimer"}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                  </Fragment>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {module.key === "students" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
          <span>{pagination.total} élève(s) · page {pagination.currentPage} sur {pagination.lastPage}</span>
          <div className="flex gap-2">
            <button
              disabled={studentPage <= 1 || query.isPending}
              onClick={() => setStudentPage((page) => Math.max(1, page - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
            >
              Précédent
            </button>
            <button
              disabled={studentPage >= pagination.lastPage || query.isPending}
              onClick={() => setStudentPage((page) => Math.min(pagination.lastPage, page + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </div>
      )}
      {["students", "enrollments"].includes(module.key) && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-details-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Dossier élève</p>
                <h2 id="student-details-title" className="mt-1 text-2xl font-semibold text-slate-900">
                  {studentDetailsQuery.isPending
                    ? "Chargement…"
                    : `${String(studentRecord.first_name ?? selectedStudent.first_name ?? "")} ${String(studentRecord.last_name ?? selectedStudent.last_name ?? "")}`.trim()}
                </h2>
              </div>
              <button onClick={() => setSelectedStudent(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Fermer
              </button>
            </div>
            {studentDetailsQuery.isError ? (
              <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
                Impossible de charger le dossier et l’historique de cet élève.
              </p>
            ) : studentDetailsQuery.isPending ? (
              <div className="mt-5 h-32 animate-pulse rounded-xl bg-slate-100" />
            ) : (
              <div className="mt-5 space-y-6">
                <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-slate-500">Identifiant scolaire</dt><dd className="font-medium text-slate-900">{String(studentDetails.school_identifier ?? "—")}</dd></div>
                  <div><dt className="text-slate-500">E-mail du compte</dt><dd className="font-medium text-slate-900">{String((studentRecord.account as RecordValue | undefined)?.email ?? "—")}</dd></div>
                  <div><dt className="text-slate-500">Date de naissance</dt><dd className="font-medium text-slate-900">{String(studentRecord.date_of_birth ?? "—")}</dd></div>
                  <div><dt className="text-slate-500">Lieu de naissance</dt><dd className="font-medium text-slate-900">{String(studentRecord.birth_place ?? "—")}</dd></div>
                </dl>
                <div>
                  <h3 className="font-semibold text-slate-900">Responsables</h3>
                  {studentParents.length ? (
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
                      {studentParents.map((parent) => (
                        <li key={String(parent.link_id)} className="py-3 text-sm">
                          <span className="font-medium text-slate-900">{String(parent.name ?? "Parent")}</span>
                          <span className="ml-2 text-slate-500">{String(parent.relationship ?? "")}</span>
                          {typeof parent.email === "string" && parent.email.length > 0 && <span className="block text-slate-600">{parent.email}</span>}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-slate-500">Aucun responsable associé.</p>}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Historique scolaire</h3>
                  {studentHistory.length ? (
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
                      {studentHistory.map((entry, index) => (
                        <li key={String(entry.enrollment_id ?? index)} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                          <span className="font-medium text-slate-900">{String(entry.academic_year ?? "Année inconnue")} · {String(entry.class ?? "Classe non attribuée")}</span>
                          <span className="text-slate-600">{frenchFeatureValue(String(entry.status ?? ""), "enrollments")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-slate-500">Aucun historique d’inscription.</p>}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900">Documents du dossier</h3>
                  {studentDocuments.length ? (
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
                      {studentDocuments.map((document) => (
                        <li key={String(document.id)} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                          <span className="font-medium text-slate-900">{String(document.title ?? "Document")}</span>
                          <span className="text-slate-600">{frenchFeatureValue(String(document.category ?? ""), "documents")}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-slate-500">Aucun document accessible dans ce dossier.</p>}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
      {module.key === "classes" && selectedClass && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-students-title"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                  {relationLabel(selectedClass.academic_year) ?? "Établissement"}
                </p>
                <h2 id="class-students-title" className="mt-1 text-2xl font-semibold text-slate-900">
                  Élèves de {String(selectedClass.name ?? "la classe")}
                </h2>
              </div>
              <button onClick={() => setSelectedClass(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Fermer
              </button>
            </div>
            {classRosterQuery.isPending ? (
              <div className="mt-5 h-32 animate-pulse rounded-xl bg-slate-100" />
            ) : classRosterQuery.isError ? (
              <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
                Impossible de charger les élèves de cette classe.
              </p>
            ) : classRosterQuery.data?.length ? (
              <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Élève</th>
                      <th className="px-4 py-3">Identifiant scolaire</th>
                      <th className="px-4 py-3">Date d’inscription</th>
                      <th className="px-4 py-3">Dossier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classRosterQuery.data.map((student, index) => (
                      <tr key={String(student.enrollment_id ?? index)}>
                        <td className="px-4 py-3 font-medium text-slate-900">{String(student.first_name ?? "")} {String(student.last_name ?? "")}</td>
                        <td className="px-4 py-3 text-slate-600">{String(student.student_identifier ?? "—")}</td>
                        <td className="px-4 py-3 text-slate-600">{readableValue(student.enrolled_at)}</td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => {
                              setSelectedClass(null);
                              setSelectedStudent(student);
                            }}
                            className="font-semibold text-blue-800 hover:underline"
                          >
                            Ouvrir
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
                Aucun élève actif n’est inscrit dans cette classe pour l’année sélectionnée.
              </p>
            )}
            <p className="mt-3 text-sm text-slate-500">{classRosterQuery.data?.length ?? 0} élève(s) actif(s)</p>
          </section>
        </div>
      )}
      {module.key === "enrollments" && portalCredentials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="portal-credentials-title" className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Inscription validée</p>
                <h2 id="portal-credentials-title" className="mt-1 text-xl font-semibold text-slate-900">Accès provisoires aux portails</h2>
              </div>
              <button type="button" onClick={() => setPortalCredentials(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Fermer</button>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-600">Ces mots de passe ne seront affichés qu’une fois. Transmettez-les directement aux personnes concernées.</p>
            {portalCredentials.student && <div className="mt-4 rounded-xl bg-blue-50 p-4 text-sm text-blue-950"><p className="font-semibold">Portail élève</p><p className="mt-2">Identifiant : <strong>{portalCredentials.student.identifier ?? "—"}</strong></p><p>Mot de passe provisoire : <strong>{portalCredentials.student.temporary_password}</strong></p></div>}
            {portalCredentials.parents.map((parent) => <div key={parent.email} className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-800"><p className="font-semibold">Portail parent · {parent.email}</p><p className="mt-2">Mot de passe provisoire : <strong>{parent.temporary_password}</strong></p></div>)}
            {!portalCredentials.student && portalCredentials.parents.length === 0 && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Aucun nouveau compte n’a été créé. Les responsables associés à des comptes existants doivent être reliés depuis la gestion des parents.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
