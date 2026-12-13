"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

type Row = Record<string, unknown>;
type GradeDraft = { score: string; mark_status: string; teacher_comment: string };

function rows(value: unknown): Row[] {
  if (Array.isArray(value)) return value.filter((row): row is Row => Boolean(row) && typeof row === "object");
  if (value && typeof value === "object") return rows((value as Row).data);
  return [];
}

function label(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";
const typeLabels: Record<string, string> = {
  interrogation: "Interrogation", devoir_surveille: "Devoir surveillé", composition: "Composition",
  pratique: "Évaluation pratique", orale: "Évaluation orale", autre: "Autre",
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
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const yearsQuery = useQuery({
    queryKey: ["gradebook-years", tenant?.id], enabled: Boolean(tenant?.id),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
  });
  const year = yearsQuery.data?.find((item) => item.status === "active") ?? yearsQuery.data?.[0];
  const yearId = label(year?.id);
  const classesQuery = useQuery({
    queryKey: ["gradebook-classes", tenant?.id, yearId], enabled: Boolean(tenant?.id && yearId),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, "classes", { academic_year_id: yearId })),
  });
  const teacherAssignmentsQuery = useQuery({
    queryKey: ["gradebook-teacher-assignments", tenant?.id], enabled: Boolean(tenant?.id && isTeacher),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, "teacher/assignments")),
  });
  const teacherClassIds = new Set((teacherAssignmentsQuery.data ?? []).map((assignment) => label((assignment.class as Row | undefined)?.id)));
  const availableClasses = isTeacher ? (classesQuery.data ?? []).filter((item) => teacherClassIds.has(label(item.id))) : (classesQuery.data ?? []);
  const selectedClass = availableClasses.find((item) => label(item.id) === classId) ?? availableClasses[0];
  const effectiveClassId = label(selectedClass?.id);
  const ownClassAssignments = (teacherAssignmentsQuery.data ?? []).filter((item) => label((item.class as Row | undefined)?.id) === effectiveClassId && item.status === "active");
  const classAssignmentsQuery = useQuery({
    queryKey: ["gradebook-class-assignments", tenant?.id, effectiveClassId],
    enabled: Boolean(tenant?.id && effectiveClassId && !isTeacher),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, `classes/${encodeURIComponent(effectiveClassId)}/subjects`)),
  });
  const assignments = isTeacher ? ownClassAssignments : (classAssignmentsQuery.data ?? []);
  const selectableAssignments = assignments.filter((assignment) => {
    if (isTeacher) return assignment.status === "active";
    return Boolean((assignment.teacher as Row | undefined)?.membership_id);
  });
  const periodsQuery = useQuery({
    queryKey: ["gradebook-periods", tenant?.id, yearId], enabled: Boolean(tenant?.id && yearId),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, `academic-years/${encodeURIComponent(yearId)}/periods`)),
  });
  const periods = (periodsQuery.data ?? []).filter((period) => period.status !== "closed");
  const period = periods.find((item) => label(item.id) === periodId) ?? periods.find((item) => item.status === "open") ?? periods[0];
  const effectivePeriodId = label(period?.id);
  const settingsQuery = useQuery({
    queryKey: ["gradebook-settings", tenant?.id], enabled: Boolean(tenant?.id && can("grades.settings.view")),
    queryFn: () => schoolApi.get<Row>(tenant!.id, "grade-settings"),
  });
  const settingsTypes = rows(settingsQuery.data?.evaluation_types).filter((item) => item.active !== false);
  const evaluationTypes = settingsTypes.length ? settingsTypes : Object.entries(typeLabels).map(([key, title]) => ({ key, label: title, active: true }));
  const evaluationsQuery = useQuery({
    queryKey: ["gradebook-evaluations", tenant?.id, yearId], enabled: Boolean(tenant?.id && yearId && can("grades.evaluations.view")),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, `academic-years/${encodeURIComponent(yearId)}/exams`)),
  });
  const evaluations = (evaluationsQuery.data ?? []).filter((item) => label(item.class_id) === effectiveClassId);
  const selectedEvaluation = evaluations.find((item) => label(item.id) === evaluationId) ?? evaluations[0];
  const evaluationKey = label(selectedEvaluation?.id);
  const studentsQuery = useQuery({
    queryKey: ["gradebook-roster", tenant?.id, effectiveClassId], enabled: Boolean(tenant?.id && effectiveClassId && can("grades.view")),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, `classes/${encodeURIComponent(effectiveClassId)}/students`)),
  });
  const gradesQuery = useQuery({
    queryKey: ["gradebook-grades", tenant?.id, yearId, evaluationKey],
    enabled: Boolean(tenant?.id && yearId && evaluationKey && selectedEvaluation?.status === "published" && can("grades.view")),
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}/grades`)),
  });
  const gradeByEnrollment = useMemo(() => new Map((gradesQuery.data ?? []).map((grade) => [label(grade.enrollment_id), grade])), [gradesQuery.data]);
  const selectedAssignment = selectableAssignments.find((item) => label((item.subject as Row | undefined)?.id) === subjectId) ?? selectableAssignments[0];
  const effectiveMaximumScore = maximumScore || label(selectedAssignment?.maximum_score) || label(settingsQuery.data?.default_maximum_score) || "20";
  const effectiveCoefficient = coefficient || label(selectedAssignment?.coefficient) || "1";
  const gradePermission = can("grades.record");
  const canCreateEvaluation = can("grades.evaluations.create");
  const canPublishEvaluation = can("grades.evaluations.update");

  async function mutate(action: () => Promise<unknown>, success: string) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); setNotice(success); }
    catch (reason) { setError(messageOf(reason)); }
    finally { setSaving(false); }
  }

  async function saveGrades() {
    if (!tenant || !yearId || !evaluationKey) return;
    const gradeRows = Object.entries(drafts).map(([enrollmentId, draft]) => ({
      enrollment_id: enrollmentId,
      mark_status: draft.mark_status,
      score: draft.mark_status === "graded" ? Number(draft.score) : null,
      teacher_comment: draft.teacher_comment || null,
    }));
    if (!gradeRows.length) { setError("Saisissez au moins une note avant d’enregistrer."); return; }
    if (gradeRows.some((grade) => grade.mark_status === "graded" && (grade.score === null || !Number.isFinite(grade.score) || grade.score < 0))) {
      setError("Vérifiez les notes saisies : elles doivent être des nombres positifs."); return;
    }
    await mutate(async () => {
      await schoolApi.post(tenant.id, `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}/grades`, { grades: gradeRows });
      setDrafts({});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["gradebook-grades", tenant.id, yearId, evaluationKey] }),
        queryClient.invalidateQueries({ queryKey: ["student-portal"] }),
        queryClient.invalidateQueries({ queryKey: ["parent-portal"] }),
      ]);
    }, "Notes enregistrées. Les parents autorisés recevront une notification et verront les notes dans le suivi de leur enfant.");
  }

  const loading = yearsQuery.isPending || classesQuery.isPending || (isTeacher && teacherAssignmentsQuery.isPending);
  if (loading) return <main className="mx-auto max-w-6xl p-8 text-sm text-slate-600">Chargement du cahier de notes…</main>;

  return <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
    <header><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">Suivi pédagogique</p><h1 className="mt-2 text-3xl font-semibold text-slate-900">Cahier de notes</h1><p className="mt-2 text-sm text-slate-600">Créez une évaluation, publiez-la, puis saisissez les notes de vos élèves. Les parents autorisés sont avertis à l’enregistrement.</p></header>
    {(error || notice) && <p role={error ? "alert" : "status"} className={`rounded-xl p-4 text-sm ${error ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`}>{error || notice}</p>}
    <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
      <label className="text-sm font-medium text-slate-700">Classe<select value={effectiveClassId} onChange={(event) => { setClassId(event.target.value); setEvaluationId(""); setSubjectId(""); }} className={`${inputClass} mt-1`}><option value="">Choisir une classe…</option>{availableClasses.map((item) => <option key={label(item.id)} value={label(item.id)}>{label(item.name)}{item.level ? ` · ${label(item.level)}` : ""}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Période<select value={effectivePeriodId} onChange={(event) => setPeriodId(event.target.value)} className={`${inputClass} mt-1`}><option value="">Choisir une période…</option>{periods.map((item) => <option key={label(item.id)} value={label(item.id)}>{label(item.name)}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Évaluation existante<select value={evaluationKey} onChange={(event) => { setEvaluationId(event.target.value); setDrafts({}); }} className={`${inputClass} mt-1`}><option value="">Choisir une évaluation…</option>{evaluations.map((item) => <option key={label(item.id)} value={label(item.id)}>{label(item.name)} · {label((item.subject as Row | undefined)?.name)} · {item.status === "published" ? "Publiée" : "Brouillon"}</option>)}</select></label>
      {!availableClasses.length && <p className="sm:col-span-3 text-sm text-amber-700">Aucune classe affectée pour l’année scolaire active.</p>}
    </section>

    {canCreateEvaluation && effectiveClassId && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><div><h2 className="text-lg font-semibold text-slate-900">Créer une évaluation</h2><p className="mt-1 text-sm text-slate-600">L’évaluation doit être publiée avant la saisie des notes.</p></div><form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => { event.preventDefault(); if (!tenant || !yearId || !period || !selectedAssignment) return; void mutate(async () => { const evaluation = await schoolApi.post<Row>(tenant.id, `academic-years/${encodeURIComponent(yearId)}/exams`, { academic_period_id: effectivePeriodId, school_class_id: effectiveClassId, subject_id: label((selectedAssignment.subject as Row | undefined)?.id), teacher_membership_id: label((selectedAssignment.teacher as Row | undefined)?.membership_id) || undefined, name, type, scheduled_at: scheduledAt || label(period.starts_on), maximum_score: Number(effectiveMaximumScore), coefficient: Number(effectiveCoefficient), status: "draft" }); setEvaluationId(label(evaluation.id)); setName(""); await queryClient.invalidateQueries({ queryKey: ["gradebook-evaluations", tenant.id, yearId] }); }, "Évaluation créée en brouillon."); }}>
      <label className="text-sm font-medium text-slate-700">Matière<select required value={label((selectedAssignment?.subject as Row | undefined)?.id)} onChange={(event) => { setSubjectId(event.target.value); setMaximumScore(""); setCoefficient(""); }} className={`${inputClass} mt-1`}><option value="">Choisir une matière…</option>{selectableAssignments.map((item) => <option key={label((item.subject as Row | undefined)?.id)} value={label((item.subject as Row | undefined)?.id)}>{label((item.subject as Row | undefined)?.name)}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Nom de l’évaluation<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. Devoir 1" className={`${inputClass} mt-1`}/></label>
      <label className="text-sm font-medium text-slate-700">Type<select required value={type} onChange={(event) => setType(event.target.value)} className={`${inputClass} mt-1`}>{evaluationTypes.map((item) => <option key={label(item.key)} value={label(item.key)}>{label(item.label) || typeLabels[label(item.key)] || label(item.key)}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Date<input required type="date" min={label(period?.starts_on)} max={label(period?.ends_on)} value={scheduledAt || label(period?.starts_on)} onChange={(event) => setScheduledAt(event.target.value)} className={`${inputClass} mt-1`}/></label>
      <label className="text-sm font-medium text-slate-700">Note maximale<input required type="number" min="0.01" step="0.01" value={effectiveMaximumScore} onChange={(event) => setMaximumScore(event.target.value)} className={`${inputClass} mt-1`}/></label>
      <label className="text-sm font-medium text-slate-700">Coefficient<input required type="number" min="0.01" step="0.01" value={effectiveCoefficient} onChange={(event) => setCoefficient(event.target.value)} className={`${inputClass} mt-1`}/></label>
      <button disabled={saving || !period || !selectedAssignment || !name.trim()} className="self-end rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Enregistrement…" : "Créer le brouillon"}</button>
    </form></section>}

    {selectedEvaluation && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">{label(selectedEvaluation.name)}</h2><p className="mt-1 text-sm text-slate-600">{label((selectedEvaluation.subject as Row | undefined)?.name)} · {label((selectedEvaluation.period as Row | undefined)?.name)} · Note sur {label(selectedEvaluation.maximum_score)}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${selectedEvaluation.status === "published" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{selectedEvaluation.status === "published" ? "Publiée" : "Brouillon"}</span></div>
      {selectedEvaluation.status !== "published" && canPublishEvaluation && <button disabled={saving} onClick={() => void mutate(async () => { await schoolApi.patch(tenant!.id, `academic-years/${encodeURIComponent(yearId)}/exams/${encodeURIComponent(evaluationKey)}`, { status: "published" }); await queryClient.invalidateQueries({ queryKey: ["gradebook-evaluations", tenant?.id, yearId] }); }, "Évaluation publiée. Vous pouvez maintenant saisir les notes.")} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Publier l’évaluation</button>}
      {selectedEvaluation.status === "published" && (can("grades.view") ? studentsQuery.isPending || gradesQuery.isPending ? <p className="text-sm text-slate-500">Chargement des élèves et des notes…</p> : studentsQuery.isError || gradesQuery.isError ? <p role="alert" className="text-sm text-red-700">{studentsQuery.error?.message ?? gradesQuery.error?.message}</p> : <><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-3">Élève</th><th className="px-3 py-3">Note / {label(selectedEvaluation.maximum_score)}</th><th className="px-3 py-3">Situation</th><th className="px-3 py-3">Commentaire à la famille</th><th className="px-3 py-3">État</th></tr></thead><tbody className="divide-y divide-slate-100">{(studentsQuery.data ?? []).map((student) => { const enrollmentId = label(student.enrollment_id); const existing = gradeByEnrollment.get(enrollmentId); const draft = drafts[enrollmentId] ?? { score: label(existing?.score), mark_status: label(existing?.mark_status) || "graded", teacher_comment: label(existing?.teacher_comment) }; return <tr key={enrollmentId}><td className="px-3 py-3 font-medium text-slate-800">{label(student.first_name)} {label(student.last_name)}{student.student_identifier ? <span className="block text-xs font-normal text-slate-500">{label(student.student_identifier)}</span> : null}</td><td className="px-3 py-3"><input aria-label={`Note de ${label(student.first_name)} ${label(student.last_name)}`} type="number" min="0" max={label(selectedEvaluation.maximum_score)} step="0.01" disabled={!gradePermission} value={draft.mark_status === "graded" ? draft.score : ""} onChange={(event) => setDrafts((current) => ({ ...current, [enrollmentId]: { ...draft, score: event.target.value } }))} className="w-28 rounded-lg border border-slate-200 px-2 py-2 disabled:bg-slate-50"/></td><td className="px-3 py-3"><select disabled={!gradePermission} value={draft.mark_status} onChange={(event) => setDrafts((current) => ({ ...current, [enrollmentId]: { ...draft, mark_status: event.target.value } }))} className="rounded-lg border border-slate-200 px-2 py-2 disabled:bg-slate-50"><option value="graded">Noté</option><option value="absent">Absent</option><option value="excused">Excusé</option><option value="exempted">Dispensé</option></select></td><td className="px-3 py-3"><input disabled={!gradePermission} value={draft.teacher_comment} onChange={(event) => setDrafts((current) => ({ ...current, [enrollmentId]: { ...draft, teacher_comment: event.target.value } }))} placeholder="Commentaire facultatif" className="min-w-52 rounded-lg border border-slate-200 px-2 py-2 disabled:bg-slate-50"/></td><td className="px-3 py-3">{existing ? "Enregistrée" : "À saisir"}</td></tr>; })}</tbody></table></div>{gradePermission && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Les notes enregistrées sont visibles par les parents qui ont l’accès « Notes ».</p><button disabled={saving || !Object.keys(drafts).length} onClick={() => void saveGrades()} className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Enregistrement…" : "Enregistrer les notes"}</button></div>}</> : <p className="text-sm text-slate-600">Vous n’avez pas l’autorisation de consulter ces notes.</p>)}
    </section>}
  </main>;
}
