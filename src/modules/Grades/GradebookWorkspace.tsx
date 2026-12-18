"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

type Row = Record<string, unknown>;
type GradeDraft = {
  score: string;
  mark_status: string;
  teacher_comment: string;
};

function rows(value: unknown): Row[] {
  if (Array.isArray(value))
    return value.filter(
      (row): row is Row => Boolean(row) && typeof row === "object",
    );
  if (value && typeof value === "object") return rows((value as Row).data);
  return [];
}

function label(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";
const typeLabels: Record<string, string> = {
  interrogation: "Interrogation",
  devoir_surveille: "Devoir surveillé",
  composition: "Composition",
  pratique: "Évaluation pratique",
  orale: "Évaluation orale",
  autre: "Autre",
};
export function GradebookWorkspace() {
  const tenant = useAppSelector((state) => state.tenant.active);
  const { can, hasRole } = usePermission();
  const queryClient = useQueryClient();
  const isTeacher = hasRole("Teacher");
  const [classId, setClassId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [evaluationId, setEvaluationId] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("interrogation");
  const [scheduledAt, setScheduledAt] = useState("");
  const [maximumScore, setMaximumScore] = useState("");
  const [coefficient, setCoefficient] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);


  const yearsQuery = useQuery({
    queryKey: ["gradebook-years", tenant?.id],
    enabled: Boolean(tenant?.id),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
  });
  const year =
    yearsQuery.data?.find((item) => item.status === "active") ??
    yearsQuery.data?.[0];
  const yearId = label(year?.id);
  const classesQuery = useQuery({
    queryKey: ["gradebook-classes", tenant?.id, yearId],
    enabled: Boolean(tenant?.id && yearId),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(tenant!.id, "classes", {
          academic_year_id: yearId,
        }),
      ),
  });
  const teacherAssignmentsQuery = useQuery({
    queryKey: ["gradebook-teacher-assignments", tenant?.id],
    enabled: Boolean(tenant?.id && isTeacher),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(tenant!.id, "teacher/assignments")),
  });
  const teacherClassIds = new Set(
    (teacherAssignmentsQuery.data ?? []).map((assignment) =>
      label((assignment.class as Row | undefined)?.id),
    ),
  );
  const availableClasses = isTeacher
    ? (classesQuery.data ?? []).filter((item) =>
        teacherClassIds.has(label(item.id)),
      )
    : (classesQuery.data ?? []);
  const selectedClass =
    availableClasses.find((item) => label(item.id) === classId) ??
    availableClasses[0];
  const effectiveClassId = label(selectedClass?.id);
  const ownClassAssignments = (teacherAssignmentsQuery.data ?? []).filter(
    (item) =>
      label((item.class as Row | undefined)?.id) === effectiveClassId &&
      item.status === "active",
  );
  const classAssignmentsQuery = useQuery({
    queryKey: ["gradebook-class-assignments", tenant?.id, effectiveClassId],
    enabled: Boolean(tenant?.id && effectiveClassId && !isTeacher),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `classes/${encodeURIComponent(effectiveClassId)}/subjects`,
        ),
      ),
  });
  const assignments = isTeacher
    ? ownClassAssignments
    : (classAssignmentsQuery.data ?? []);
  const selectableAssignments = assignments.filter((assignment) => {
    if (isTeacher) return assignment.status === "active";
    return Boolean((assignment.teacher as Row | undefined)?.membership_id);
  });
  const periodsQuery = useQuery({
    queryKey: ["gradebook-periods", tenant?.id, yearId],
    enabled: Boolean(tenant?.id && yearId),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `academic-years/${encodeURIComponent(yearId)}/periods`,
        ),
      ),
  });
  const periods = (periodsQuery.data ?? []).filter(
    (period) => period.status !== "closed",
  );
  const period =
    periods.find((item) => label(item.id) === periodId) ??
    periods.find((item) => item.status === "open") ??
    periods[0];
  const effectivePeriodId = label(period?.id);
  const settingsQuery = useQuery({
    queryKey: ["gradebook-settings", tenant?.id],
    enabled: Boolean(tenant?.id && can("grades.settings.view")),
    queryFn: () => schoolApi.get<Row>(tenant!.id, "grade-settings"),
  });
  const settingsTypes = rows(settingsQuery.data?.evaluation_types).filter(
    (item) => item.active !== false,
  );
  const evaluationTypes = settingsTypes.length
    ? settingsTypes
    : Object.entries(typeLabels).map(([key, title]) => ({
        key,
        label: title,
        active: true,
      }));
  const effectiveType = evaluationTypes.some((item) => label(item.key) === type)
    ? type
    : label(evaluationTypes[0]?.key);
  const evaluationsQuery = useQuery({
    queryKey: ["gradebook-evaluations", tenant?.id, yearId],
    enabled: Boolean(tenant?.id && yearId && can("grades.evaluations.view")),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `academic-years/${encodeURIComponent(yearId)}/exams`,
        ),
      ),
  });
  const evaluations = (evaluationsQuery.data ?? []).filter(
    (item) =>
      label(item.class_id) === effectiveClassId &&
      label(item.academic_period_id) === effectivePeriodId,
  );
  const selectedEvaluation =
    evaluations.find((item) => label(item.id) === evaluationId) ??
    evaluations[0];
  const evaluationKey = label(selectedEvaluation?.id);
  const [draftsRestored, setDraftsRestored] = useState(false);
  const draftStorageKey = `gradebook-drafts:${tenant?.id ?? ""}:${yearId}:${evaluationId || label(evaluationsQuery.data?.[0]?.id)}`;

  useEffect(() => {
    if (typeof window === "undefined" || !draftStorageKey) return;
    try {
      const saved = window.localStorage.getItem(draftStorageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setDrafts(parsed as Record<string, GradeDraft>);
        }
      }
    } catch {
      // Local storage may be unavailable in private or restricted browsing modes.
    }
    setDraftsRestored(true);
  }, [draftStorageKey]);

  useEffect(() => {
    if (!draftsRestored || typeof window === "undefined") return;
    try {
      if (Object.keys(drafts).length) {
        window.localStorage.setItem(draftStorageKey, JSON.stringify(drafts));
      } else {
        window.localStorage.removeItem(draftStorageKey);
      }
    } catch {
      // Keep the in-memory draft usable when browser storage is full or disabled.
    }
  }, [draftStorageKey, drafts, draftsRestored]);
  const studentsQuery = useQuery({
    queryKey: ["gradebook-roster", tenant?.id, effectiveClassId],
    enabled: Boolean(tenant?.id && effectiveClassId && can("grades.view")),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `classes/${encodeURIComponent(effectiveClassId)}/students`,
        ),
      ),
  });
  const gradesQuery = useQuery({
    queryKey: ["gradebook-grades", tenant?.id, yearId, evaluationKey],
    enabled: Boolean(
      tenant?.id &&
      yearId &&
      evaluationKey &&
      selectedEvaluation?.status === "published" &&
      can("grades.view"),
    ),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}/grades`,
        ),
      ),
  });
  const gradeByEnrollment = useMemo(
    () =>
      new Map(
        (gradesQuery.data ?? []).map((grade) => [
          label(grade.enrollment_id),
          grade,
        ]),
      ),
    [gradesQuery.data],
  );
  const summaryQuery = useQuery({
    queryKey: [
      "gradebook-summary",
      tenant?.id,
      yearId,
      effectiveClassId,
      effectivePeriodId,
    ],
    enabled: Boolean(
      tenant?.id &&
      yearId &&
      effectiveClassId &&
      effectivePeriodId &&
      can("grades.view"),
    ),
    queryFn: () =>
      schoolApi.get<Row>(
        tenant!.id,
        `academic-years/${encodeURIComponent(yearId)}/grade-summary`,
        {
          class_id: effectiveClassId,
          period_id: effectivePeriodId,
        },
      ),
  });
  const summaryByEnrollment = useMemo(
    () =>
      new Map(
        rows(summaryQuery.data?.students).map((item) => [
          label(item.enrollment_id),
          item,
        ]),
      ),
    [summaryQuery.data],
  );
  const selectedAssignment =
    selectableAssignments.find(
      (item) => label((item.subject as Row | undefined)?.id) === subjectId,
    ) ?? selectableAssignments[0];
  const effectiveMaximumScore =
    maximumScore ||
    label(selectedAssignment?.maximum_score) ||
    label(settingsQuery.data?.default_maximum_score) ||
    "20";
  const effectiveCoefficient =
    coefficient || label(selectedAssignment?.coefficient) || "1";
  const gradePermission = can("grades.record");
  const canCreateEvaluation = can("grades.evaluations.create");
  const canPublishEvaluation = can("grades.evaluations.update");
  const visibleStudents = (studentsQuery.data ?? []).filter((student) =>
    `${label(student.first_name)} ${label(student.last_name)} ${label(student.student_identifier)}`
      .toLocaleLowerCase("fr")
      .includes(studentSearch.toLocaleLowerCase("fr")),
  );
  const enteredCount = (studentsQuery.data ?? []).filter((student) =>
    gradeByEnrollment.has(label(student.enrollment_id)),
  ).length;
  const missingCount = Math.max(0, (studentsQuery.data ?? []).length - enteredCount);

  async function mutate(action: () => Promise<unknown>, success: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(success);
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setSaving(false);
    }
  }

  async function saveGrades() {
    if (!tenant || !yearId || !evaluationKey) return;
    const gradeRows = Object.entries(drafts).map(([enrollmentId, draft]) => ({
      enrollment_id: enrollmentId,
      mark_status: draft.mark_status,
      score: draft.mark_status === "graded" ? Number(draft.score) : null,
      teacher_comment: draft.teacher_comment || null,
    }));
    if (!gradeRows.length) {
      setError("Saisissez au moins une note avant d’enregistrer.");
      return;
    }
    if (
      gradeRows.some(
        (grade) =>
          grade.mark_status === "graded" &&
          (grade.score === null ||
            !Number.isFinite(grade.score) ||
            grade.score < 0),
      )
    ) {
      setError(
        "Vérifiez les notes saisies : elles doivent être des nombres positifs.",
      );
      return;
    }
    await mutate(async () => {
      await schoolApi.post(
        tenant.id,
        `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}/grades`,
        { grades: gradeRows },
      );
      setDrafts({});
      try {
        window.localStorage.removeItem(draftStorageKey);
      } catch {
        // Saving to the server remains successful if local cleanup is unavailable.
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["gradebook-grades", tenant.id, yearId, evaluationKey],
        }),
        queryClient.invalidateQueries({
          queryKey: ["gradebook-summary", tenant.id, yearId],
        }),
        queryClient.invalidateQueries({ queryKey: ["student-portal"] }),
        queryClient.invalidateQueries({ queryKey: ["parent-portal"] }),
      ]);
    }, "Notes enregistrées. Les parents autorisés recevront une notification et verront les notes dans le suivi de leur enfant.");
  }

  const loading =
    yearsQuery.isPending ||
    classesQuery.isPending ||
    (isTeacher && teacherAssignmentsQuery.isPending);
  if (loading)
    return (
      <main className="mx-auto max-w-6xl p-8 text-sm text-slate-600">
        Chargement du cahier de notes…
      </main>
    );

  return (
    <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-7 lg:px-9">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-800">
            Espace enseignant · {label(year?.name) || "Année scolaire active"}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Mon cahier de notes
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Retrouvez votre classe, vos évaluations et la saisie des notes dans
            un même cahier.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">
          <span className="mr-2 inline-block size-2 rounded-full bg-emerald-500" />
          {saving ? "Enregistrement en cours…" : "Prêt à saisir"}
        </div>
      </header>
      {(error || notice) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-xl p-4 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}
        >
          {error || notice}
        </p>
      )}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <span className="flex size-6 items-center justify-center rounded-full bg-blue-50 text-blue-800">
            1
          </span>
          Repères du cahier
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <label className="text-xs font-semibold text-slate-600">
            Classe
            <select
              value={effectiveClassId}
              onChange={(event) => {
                setClassId(event.target.value);
                setEvaluationId("");
                setSubjectId("");
              }}
              className={`${inputClass} mt-1.5 font-medium text-slate-900`}
            >
              <option value="">Choisir une classe…</option>
              {availableClasses.map((item) => (
                <option key={label(item.id)} value={label(item.id)}>
                  {label(item.name)}
                  {item.level ? ` · ${label(item.level)}` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Période académique
            <select
              value={effectivePeriodId}
              onChange={(event) => setPeriodId(event.target.value)}
              className={`${inputClass} mt-1.5 font-medium text-slate-900`}
            >
              <option value="">Choisir une période…</option>
              {periods.map((item) => (
                <option key={label(item.id)} value={label(item.id)}>
                  {label(item.name)}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600">
            Évaluation
            <select
              value={evaluationKey}
              onChange={(event) => {
                setEvaluationId(event.target.value);
                setDrafts({});
              }}
              className={`${inputClass} mt-1.5 font-medium text-slate-900`}
            >
              <option value="">Choisir une évaluation…</option>
              {evaluations.map((item) => (
                <option key={label(item.id)} value={label(item.id)}>
                  {label(item.name)} ·{" "}
                  {label((item.subject as Row | undefined)?.name)} ·{" "}
                  {item.status === "published" ? "Publiée" : "Brouillon"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!availableClasses.length && (
          <p className="sm:col-span-3 text-sm text-amber-700">
            Aucune classe affectée pour l’année scolaire active.
          </p>
        )}
      </section>

      {canCreateEvaluation && effectiveClassId && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Créer une évaluation
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              L’évaluation doit être publiée avant la saisie des notes.
            </p>
          </div>
          <form
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!tenant || !yearId || !period || !selectedAssignment) return;
              void mutate(async () => {
                const evaluation = await schoolApi.post<Row>(
                  tenant.id,
                  `academic-years/${encodeURIComponent(yearId)}/exams`,
                  {
                    academic_period_id: effectivePeriodId,
                    school_class_id: effectiveClassId,
                    subject_id: label(
                      (selectedAssignment.subject as Row | undefined)?.id,
                    ),
                    teacher_membership_id:
                      label(
                        (selectedAssignment.teacher as Row | undefined)
                          ?.membership_id,
                      ) || undefined,
                    name,
                    type: effectiveType,
                    scheduled_at: scheduledAt || label(period.starts_on),
                    maximum_score: Number(effectiveMaximumScore),
                    coefficient: Number(effectiveCoefficient),
                    status: "draft",
                  },
                );
                setEvaluationId(label(evaluation.id));
                setName("");
                await queryClient.invalidateQueries({
                  queryKey: ["gradebook-evaluations", tenant.id, yearId],
                });
              }, "Évaluation créée en brouillon.");
            }}
          >
            <label className="text-sm font-medium text-slate-700">
              Matière
              <select
                required
                value={label(
                  (selectedAssignment?.subject as Row | undefined)?.id,
                )}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setMaximumScore("");
                  setCoefficient("");
                }}
                className={`${inputClass} mt-1`}
              >
                <option value="">Choisir une matière…</option>
                {selectableAssignments.map((item) => (
                  <option
                    key={label((item.subject as Row | undefined)?.id)}
                    value={label((item.subject as Row | undefined)?.id)}
                  >
                    {label((item.subject as Row | undefined)?.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Nom de l’évaluation
              <input
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Devoir 1"
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Type
              <select
                required
                value={effectiveType}
                onChange={(event) => setType(event.target.value)}
                className={`${inputClass} mt-1`}
              >
                {evaluationTypes.map((item) => (
                  <option key={label(item.key)} value={label(item.key)}>
                    {label(item.label) ||
                      typeLabels[label(item.key)] ||
                      label(item.key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Date
              <input
                required
                type="date"
                min={label(period?.starts_on)}
                max={label(period?.ends_on)}
                value={scheduledAt || label(period?.starts_on)}
                onChange={(event) => setScheduledAt(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Note maximale
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={effectiveMaximumScore}
                onChange={(event) => setMaximumScore(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Coefficient
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={effectiveCoefficient}
                onChange={(event) => setCoefficient(event.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <button
              disabled={
                saving || !period || !selectedAssignment || !name.trim()
              }
              className="self-end rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Enregistrement…" : "Créer le brouillon"}
            </button>
          </form>
        </section>
      )}

      {selectedEvaluation && (
        <section className="space-y-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-5 py-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                {label((selectedEvaluation.subject as Row | undefined)?.name)} ·{" "}
                {label((selectedEvaluation.period as Row | undefined)?.name)}
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-950">
                {label(selectedEvaluation.name)}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Barème : {label(selectedEvaluation.maximum_score)} points ·{" "}
                {enteredCount} notes saisies · {missingCount} à compléter
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${selectedEvaluation.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}
            >
              {selectedEvaluation.status === "published"
                ? "● Publiée"
                : "Brouillon"}
            </span>
          </div>
          {selectedEvaluation.status !== "published" &&
            canPublishEvaluation && (
              <button
                disabled={saving}
                onClick={() =>
                  void mutate(async () => {
                    await schoolApi.patch(
                      tenant!.id,
                      `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}`,
                      { status: "published" },
                    );
                    await queryClient.invalidateQueries({
                      queryKey: ["gradebook-evaluations", tenant?.id, yearId],
                    });
                  }, "Évaluation publiée. Vous pouvez maintenant saisir les notes.")
                }
                className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Publier l’évaluation
              </button>
            )}
          {selectedEvaluation.status === "published" &&
            (can("grades.view") ? (
              studentsQuery.isPending || gradesQuery.isPending ? (
                <p className="px-5 py-8 text-sm text-slate-500">
                  Chargement des élèves et des notes…
                </p>
              ) : studentsQuery.isError || gradesQuery.isError ? (
                <p role="alert" className="p-5 text-sm text-red-700">
                  {studentsQuery.error?.message ?? gradesQuery.error?.message}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
                    <p className="text-sm text-slate-600">
                      <b className="text-slate-900">
                        {(studentsQuery.data ?? []).length} élèves
                      </b>{" "}
                      dans cette classe · {missingCount} note{missingCount === 1 ? "" : "s"} manquante{missingCount === 1 ? "" : "s"}
                    </p>
                    <input
                      aria-label="Rechercher un élève"
                      value={studentSearch}
                      onChange={(event) => setStudentSearch(event.target.value)}
                      placeholder="Rechercher un élève…"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-64"
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1160px] text-left text-sm">
                      <thead className="bg-[var(--primary)] text-[11px] font-bold uppercase tracking-wide text-white">
                        <tr>
                          <th className="w-14 px-4 py-3 text-center">N°</th>
                          <th className="w-36 px-3 py-3">Matricule</th>
                          <th className="px-3 py-3">Nom et prénom</th>
                          <th className="w-36 px-3 py-3">
                            {label(selectedEvaluation.name)}
                            <span className="mt-1 block text-[10px] font-medium normal-case text-blue-100">
                              / {label(selectedEvaluation.maximum_score)}
                            </span>
                          </th>
                          <th className="w-36 px-3 py-3">Moyenne période</th>
                          <th className="w-28 px-3 py-3">Rang général</th>
                          <th className="w-32 px-3 py-3">Situation</th>
                          <th className="min-w-56 px-3 py-3">Observation</th>
                          <th className="w-32 px-3 py-3">Saisie</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleStudents.map((student, index) => {
                          const enrollmentId = label(student.enrollment_id);
                          const existing = gradeByEnrollment.get(enrollmentId);
                          const summary = summaryByEnrollment.get(enrollmentId);
                          const draft = drafts[enrollmentId] ?? {
                            score: label(existing?.score),
                            mark_status:
                              label(existing?.mark_status) || "graded",
                            teacher_comment: label(existing?.teacher_comment),
                          };
                          const changed = Boolean(drafts[enrollmentId]);
                          return (
                            <tr
                              key={enrollmentId}
                              className="hover:bg-blue-50/40"
                            >
                              <td className="px-4 py-3 text-center font-mono text-xs text-slate-400">
                                {String(index + 1).padStart(2, "0")}
                              </td>
                              <td className="px-3 py-3 font-mono text-xs text-slate-500">
                                {label(student.student_identifier) || "—"}
                              </td>
                              <td className="px-3 py-3 font-semibold text-slate-800">
                                {label(student.last_name)}{" "}
                                {label(student.first_name)}
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  aria-label={`Note de ${label(student.first_name)} ${label(student.last_name)}`}
                                  type="number"
                                  min="0"
                                  max={label(selectedEvaluation.maximum_score)}
                                  step="0.01"
                                  disabled={!gradePermission}
                                  value={
                                    draft.mark_status === "graded"
                                      ? draft.score
                                      : ""
                                  }
                                  onChange={(event) =>
                                    setDrafts((current) => ({
                                      ...current,
                                      [enrollmentId]: {
                                        ...draft,
                                        score: event.target.value,
                                      },
                                    }))
                                  }
                                  className={`w-24 rounded-lg border px-2.5 py-2 font-mono font-semibold outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 ${changed ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"}`}
                                />
                              </td>
                              <td className="bg-emerald-50/70 px-3 py-3 text-center font-bold tabular-nums text-slate-800">
                                {summary?.average != null
                                  ? Number(summary.average)
                                      .toFixed(2)
                                      .replace(".", ",")
                                  : "—"}
                              </td>
                              <td className="px-3 py-3 text-center font-semibold tabular-nums text-slate-700">
                                {String(summary?.rank ?? "—")}
                              </td>
                              <td className="px-3 py-2">
                                <select
                                  disabled={!gradePermission}
                                  value={draft.mark_status}
                                  onChange={(event) =>
                                    setDrafts((current) => ({
                                      ...current,
                                      [enrollmentId]: {
                                        ...draft,
                                        mark_status: event.target.value,
                                      },
                                    }))
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs disabled:bg-slate-50"
                                >
                                  <option value="graded">Noté</option>
                                  <option value="absent">Absent</option>
                                  <option value="excused">Excusé</option>
                                  <option value="exempted">Dispensé</option>
                                </select>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  aria-label={`Observation de ${label(student.first_name)} ${label(student.last_name)}`}
                                  disabled={!gradePermission}
                                  value={draft.teacher_comment}
                                  onChange={(event) =>
                                    setDrafts((current) => ({
                                      ...current,
                                      [enrollmentId]: {
                                        ...draft,
                                        teacher_comment: event.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Observation facultative"
                                  className="w-full min-w-48 rounded-lg border border-slate-200 px-2.5 py-2 text-xs outline-none focus:border-blue-500 disabled:bg-slate-50"
                                />
                              </td>
                              <td className="px-3 py-3">
                                {changed ? (
                                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                    Modifiée
                                  </span>
                                ) : existing ? (
                                  <span
                                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${existing.status === "validated" ? "bg-emerald-50 text-emerald-800" : "bg-blue-50 text-blue-800"}`}
                                  >
                                    {existing.status === "validated"
                                      ? "Validée"
                                      : "En attente"}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">
                                    À saisir
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!visibleStudents.length && (
                      <p className="px-5 py-10 text-center text-sm text-slate-500">
                        Aucun élève ne correspond à cette recherche.
                      </p>
                    )}
                  </div>
                  {gradePermission && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                      <p className="text-xs text-slate-500">
                        Moyenne et rang calculés selon les règles de
                        l’établissement. La moyenne affichée est générale pour
                        la période.
                      </p>
                      <button
                        disabled={saving || !Object.keys(drafts).length}
                        onClick={() => void saveGrades()}
                        className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-900 disabled:opacity-50"
                      >
                        {saving
                          ? "Enregistrement…"
                          : `Enregistrer les notes${Object.keys(drafts).length ? ` · ${Object.keys(drafts).length}` : ""}`}
                      </button>
                    </div>
                  )}
                </>
              )
            ) : (
              <p className="p-5 text-sm text-slate-600">
                Vous n’avez pas l’autorisation de consulter ces notes.
              </p>
            ))}
        </section>
      )}
    </main>
  );
}
