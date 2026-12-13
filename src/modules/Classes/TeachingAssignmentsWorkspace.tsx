"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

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
  const [subjectId, setSubjectId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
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
  const selectedLevelId = text(selectedClass?.school_level_id ?? (selectedClass?.level as Row | undefined)?.id);
  const assignmentsQuery = useQuery({
    queryKey: ["class-subject-assignments", school?.id, selectedClassId], enabled: Boolean(school?.id && selectedClassId && !isTeacher),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, `classes/${encodeURIComponent(selectedClassId)}/subjects`)),
  });
  const visibleAssignments = isTeacher
    ? (ownAssignmentsQuery.data ?? []).filter((item) => item.status === "active" && text((item.class as Row | undefined)?.id) === selectedClassId)
    : assignmentsQuery.data ?? [];
  const subjectsQuery = useQuery({
    queryKey: ["teaching-assignment-subjects", school?.id, selectedLevelId],
    enabled: Boolean(school?.id && selectedLevelId && canManage),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "subjects", { school_level_id: selectedLevelId })),
  });
  const assignedSubjects = new Set((assignmentsQuery.data ?? []).map((item) => text((item.subject as Row | undefined)?.id)));
  const availableSubjects = (subjectsQuery.data ?? []).filter((item) => !assignedSubjects.has(text(item.id)));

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
    <header><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">Organisation des classes</p><h1 className="mt-2 text-3xl font-semibold text-slate-900">Affectations des enseignants</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Une matière est d’abord créée dans le catalogue et associée à un niveau. Ici, le secrétariat affecte cette matière et son enseignant à une classe. Le professeur responsable de classe est un autre rôle.</p></header>
    {message && <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">{message}</p>}
    {credentials && <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><h2 className="font-semibold">Identifiants temporaires à transmettre à l’enseignant</h2><p className="mt-2">Connexion : <strong>{credentials.email}</strong></p><p>Mot de passe provisoire : <strong className="select-all">{credentials.password}</strong></p><p className="mt-2">Le mot de passe devra être changé à la première connexion. Copiez-le maintenant, il ne sera plus affiché après avoir quitté cet écran.</p><button type="button" onClick={() => setCredentials(null)} className="mt-3 font-semibold underline">Masquer les identifiants</button></section>}
    <div className="max-w-xl"><label className="block text-sm font-medium text-slate-700">Classe · année scolaire active<select value={selectedClassId} onChange={(event) => { setClassId(event.target.value); setSubjectId(""); }} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Choisir une classe…</option>{visibleClasses.map((item) => { const level = item.level as Row | undefined; return <option key={text(item.id)} value={text(item.id)}>{text(item.name)}{text(level?.name) ? ` · ${text(level?.name)}` : ""}</option>; })}</select></label><p className="mt-1 text-xs leading-5 text-slate-500">Cette liste contient toutes les classes déjà créées pour l’année active. Les niveaux CI, CP, 6e, etc. doivent être créés comme classes depuis <Link href="/dashboard/classes" className="font-semibold text-blue-800 underline">Classes</Link>.{!isTeacher && classesQuery.data ? ` ${classesQuery.data.length} classe(s) disponible(s).` : ""}</p></div>
    {yearsQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">Impossible de charger l’année scolaire : {yearsQuery.error.message}</p> : yearsQuery.isPending || classesQuery.isPending || (isTeacher && ownAssignmentsQuery.isPending) ? <p className="rounded-xl bg-white p-5 text-sm text-slate-500">Chargement des classes…</p> : classesQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-5 text-sm text-red-800">Impossible de charger les classes : {classesQuery.error.message}</p> : !selectedClass ? <p className="rounded-xl bg-white p-5 text-sm text-slate-600">{year ? "Aucune classe active n’est disponible pour l’année scolaire active." : yearsQuery.data?.length ? "Aucune année scolaire n’est active. Activez l’année scolaire concernée pour afficher ses classes." : "Aucune année scolaire n’est configurée pour cet établissement."}</p> : <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-semibold text-slate-900">Matières et enseignants associés</h2>{(assignmentsQuery.isPending && !isTeacher) || (isTeacher && ownAssignmentsQuery.isPending) ? <p className="mt-4 text-sm text-slate-500">Chargement des affectations…</p> : assignmentsQuery.isError && !isTeacher ? <p role="alert" className="mt-4 text-sm text-red-700">{assignmentsQuery.error.message}</p> : visibleAssignments.length ? <div className="mt-3 divide-y divide-slate-100">{visibleAssignments.map((assignment) => { const subject = assignment.subject as Row | undefined; const teacher = assignment.teacher as Row | undefined; return <div key={text(assignment.id)} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span className="font-medium text-slate-800">{text(subject?.name)}</span><span className="text-slate-600">{isTeacher ? "Vous" : text(teacher?.name) || "Aucun enseignant affecté"}</span>{canManage && <button disabled={busy} onClick={() => void save(() => schoolApi.delete(school!.id, `classes/${encodeURIComponent(selectedClassId)}/subjects/${encodeURIComponent(text(assignment.id))}`), "Affectation retirée de la classe.")} className="text-red-700 hover:underline disabled:opacity-50">Retirer</button>}</div>; })}</div> : <p className="mt-3 text-sm text-slate-500">Aucune matière n’est affectée à cette classe.</p>}</section>
      {canManage && <form onSubmit={(event) => { event.preventDefault(); setCredentials(null); void save(async () => {
        const response = await schoolApi.post<Row>(school!.id, "teachers", {
          first_name: firstName.trim(), last_name: lastName.trim(), email: email.trim() || null,
          phone: phone.trim() || null, school_class_id: selectedClassId, subject_id: subjectId,
        });
        const temp = response.temporary_credentials as Row | undefined;
        if (temp && typeof temp.email === "string" && typeof temp.password === "string") setCredentials({ email: temp.email, password: temp.password });
        return response;
      }, "Enseignant créé et affecté à la classe.").then(() => {
        setFirstName(""); setLastName(""); setEmail(""); setPhone(""); setSubjectId("");
        void queryClient.invalidateQueries({ queryKey: ["workspace", school?.id, "teachers"] });
      }); }} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3"><h2 className="text-lg font-semibold text-slate-900">Ajouter un nouvel enseignant</h2><p className="mt-1 text-sm text-slate-600">Saisissez son nom, choisissez sa matière : son compte, son profil et son affectation à {text(selectedClass.name)} seront créés ensemble. L’adresse e-mail est facultative.</p></div>
        <label className="text-sm font-medium text-slate-700">Prénom<input required maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Nom<input required maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Matière<select required value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"><option value="">Choisir une matière…</option>{availableSubjects.map((item) => <option key={text(item.id)} value={text(item.id)}>{text(item.name)} · {text(item.code)}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">E-mail (facultatif)<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <label className="text-sm font-medium text-slate-700">Téléphone (facultatif)<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
        <button disabled={busy || !firstName.trim() || !lastName.trim() || !subjectId || subjectsQuery.isPending} className="self-end rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Créer et affecter</button>
        {subjectsQuery.isError ? <p role="alert" className="sm:col-span-2 text-sm text-red-700">Impossible de charger les matières : {subjectsQuery.error.message}</p> : !subjectsQuery.isPending && availableSubjects.length === 0 ? <p className="sm:col-span-2 text-sm text-amber-800">{(subjectsQuery.data ?? []).length > 0 ? "Toutes les matières configurées pour ce niveau sont déjà affectées à cette classe." : "Aucune matière n’est configurée pour ce niveau. Dans Structure pédagogique → Matières, ouvrez chaque matière concernée, cochez le niveau de cette classe, puis enregistrez."}</p> : null}
      </form>}
    </>}
    {!canManage && !isTeacher && <p className="text-sm text-slate-500">La gestion des affectations est réservée au secrétariat et à l’administration autorisés.</p>}
  </main>;
}
