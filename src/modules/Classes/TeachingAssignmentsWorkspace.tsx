"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { TeacherOnboardingWizard } from "./TeacherOnboardingWizard";

type Row = Record<string, unknown>;

function rows(value: unknown): Row[] {
  if (Array.isArray(value)) return value.filter((row): row is Row => Boolean(row) && typeof row === "object");
  if (value && typeof value === "object") return rows((value as Row).data);
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

export function TeachingAssignmentsWorkspace() {
  const school = useAppSelector((state) => state.tenant.active);
  const { can, hasRole } = usePermission();
  const queryClient = useQueryClient();
  const [classId, setClassId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const isTeacher = hasRole("Teacher");
  const canManage = can("teaching.assignments.manage") && !isTeacher;
  const yearsQuery = useQuery({
    queryKey: ["teaching-assignment-years", school?.id], enabled: Boolean(school?.id),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "academic-years")),
  });
  const year = yearsQuery.data?.find((item) => item.status === "active");
  const yearId = text(year?.id);
  const classesQuery = useQuery({
    queryKey: ["teaching-assignment-classes", school?.id, yearId], enabled: Boolean(school?.id && yearId),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "classes", { academic_year_id: yearId })),
  });
  const ownAssignmentsQuery = useQuery({
    queryKey: ["own-teaching-assignments", school?.id], enabled: Boolean(school?.id && isTeacher),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "teacher/assignments")),
  });
  const ownClassIds = new Set((ownAssignmentsQuery.data ?? []).filter((item) => item.status === "active").map((item) => text((item.class as Row | undefined)?.id)));
  const visibleClasses = isTeacher ? (classesQuery.data ?? []).filter((item) => ownClassIds.has(text(item.id))) : (classesQuery.data ?? []);
  const selectedClass = visibleClasses.find((item) => text(item.id) === classId) ?? visibleClasses[0];
  const selectedClassId = text(selectedClass?.id);
  // SchoolClassResource exposes the level as `level: { id, name }`.
  const assignmentsQuery = useQuery({
    queryKey: ["class-subject-assignments", school?.id, selectedClassId], enabled: Boolean(school?.id && selectedClassId && !isTeacher),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, `classes/${encodeURIComponent(selectedClassId)}/subjects`)),
  });
  const visibleAssignments = isTeacher
    ? (ownAssignmentsQuery.data ?? []).filter((item) => item.status === "active" && text((item.class as Row | undefined)?.id) === selectedClassId)
    : assignmentsQuery.data ?? [];
  async function save(action: () => Promise<unknown>, success: string) {
    if (!school) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await queryClient.invalidateQueries({ queryKey: ["class-subject-assignments", school.id, selectedClassId] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d’enregistrer cette affectation.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
    <header><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">Gestion du personnel enseignant</p><h1 className="mt-2 text-3xl font-semibold text-slate-900">Enseignants et affectations</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Créez le compte et le profil, choisissez les classes et les matières, puis préparez disponibilités et emplois du temps dans un même assistant.</p></header>
    {canManage && school && (yearsQuery.isPending || (Boolean(yearId) && classesQuery.isPending) ? <p className="rounded-xl bg-white p-5 text-sm text-slate-600">Chargement de l’année scolaire et des classes…</p> : yearsQuery.isError || classesQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">Impossible de préparer l’assistant : {(yearsQuery.error ?? classesQuery.error)?.message}</p> : !yearId ? <p className="rounded-xl bg-amber-50 p-5 text-sm text-amber-900">Aucune année scolaire active. Activez une année scolaire avant de choisir les classes de l’enseignant.</p> : <TeacherOnboardingWizard schoolId={school.id} classes={classesQuery.data ?? []} />)}
    <details open={!canManage} className="rounded-2xl border border-slate-200 bg-white p-5">
      <summary className="cursor-pointer list-none font-semibold text-slate-900">Consulter les affectations existantes</summary>
    {message && <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">{message}</p>}
    <div className="max-w-xl"><label className="block text-sm font-medium text-slate-700">Classe · année scolaire active<select value={selectedClassId} onChange={(event) => { setClassId(event.target.value) }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Choisir une classe…</option>{visibleClasses.map((item) => { const level = item.level as Row | undefined; const series = item.series as Row | undefined; return <option key={text(item.id)} value={text(item.id)}>{text(item.name)}{text(level?.name) ? ` · ${text(level?.name)}` : ""}{text(series?.name) ? ` · Série ${text(series?.name)}` : ""}</option>; })}</select></label><p className="mt-1 text-xs leading-5 text-slate-500">Cette liste contient toutes les classes déjà créées pour l’année active. Les niveaux CI, CP, 6e, etc. doivent être créés comme classes depuis <Link href="/dashboard/classes" className="font-semibold text-blue-800 underline">Classes</Link>.{!isTeacher && classesQuery.data ? ` ${classesQuery.data.length} classe(s) disponible(s).` : ""}</p></div>
    {yearsQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">Impossible de charger l’année scolaire : {yearsQuery.error.message}</p> : yearsQuery.isPending || classesQuery.isPending || (isTeacher && ownAssignmentsQuery.isPending) ? <p className="rounded-xl bg-white p-5 text-sm text-slate-500">Chargement des classes…</p> : classesQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">Impossible de charger les classes : {classesQuery.error.message}</p> : !selectedClass ? <p className="rounded-xl bg-white p-5 text-sm text-slate-600">{year ? "Aucune classe active n’est disponible pour l’année scolaire active." : yearsQuery.data?.length ? "Aucune année scolaire n’est active. Activez l’année scolaire concernée pour afficher ses classes." : "Aucune année scolaire n’est configurée pour cet établissement."}</p> : <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-semibold text-slate-900">Matières et enseignants associés</h2>{(assignmentsQuery.isPending && !isTeacher) || (isTeacher && ownAssignmentsQuery.isPending) ? <p className="mt-4 text-sm text-slate-500">Chargement des affectations…</p> : assignmentsQuery.isError && !isTeacher ? <p role="alert" className="mt-4 text-sm text-red-700">{assignmentsQuery.error.message}</p> : visibleAssignments.length ? <div className="mt-3 divide-y divide-slate-100">{visibleAssignments.map((assignment) => { const subject = assignment.subject as Row | undefined; const teacher = assignment.teacher as Row | undefined; return <div key={text(assignment.id)} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span className="font-medium text-slate-800">{text(subject?.name)}</span><span className="text-slate-600">{isTeacher ? "Vous" : text(teacher?.name) || "Aucun enseignant affecté"}</span>{canManage && <button disabled={busy} onClick={() => void save(() => schoolApi.delete(school!.id, `classes/${encodeURIComponent(selectedClassId)}/subjects/${encodeURIComponent(text(assignment.id))}`), "Affectation retirée de la classe.")} className="text-red-700 hover:underline disabled:opacity-50">Retirer</button>}</div>; })}</div> : <p className="mt-3 text-sm text-slate-500">Aucune matière n’est affectée à cette classe.</p>}</section>
    </>}
    </details>
    {!canManage && !isTeacher && <p className="text-sm text-slate-500">La gestion des affectations est réservée au secrétariat et à l’administration autorisés.</p>}
  </main>;
}
