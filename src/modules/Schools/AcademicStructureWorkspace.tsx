"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

type Row = Record<string, unknown>;
type SubjectLevelDraft = { enabled: boolean; coefficient: string; maximum_score: string; is_required: boolean };

const cycles = [
  { name: "Premier cycle · CI à CM2", levels: ["CI", "CP", "CE1", "CE2", "CM1", "CM2"] },
  { name: "Second cycle · 6e à Terminale", levels: ["6e", "5e", "4e", "3e", "2nde", "1ère", "Terminale"] },
];

function rows(value: unknown): Row[] {
  if (Array.isArray(value)) return value.filter((row): row is Row => Boolean(row) && typeof row === "object");
  if (value && typeof value === "object") return rows((value as Row).data);
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";

function SubjectLevelSettings({
  schoolId,
  subject,
  levels,
}: {
  schoolId: string | number;
  subject: Row;
  levels: Row[];
}) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, SubjectLevelDraft>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const currentQuery = useQuery({
    queryKey: ["subject-level-settings", schoolId, subject.id],
    queryFn: async () => rows(await schoolApi.get<unknown>(schoolId, `subjects/${encodeURIComponent(String(subject.id))}/levels`)),
  });
  const currentLevels = currentQuery.data ?? [];
  const currentByLevel = new Map(currentLevels.map((setting) => [text(setting.school_level_id), setting]));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = levels.flatMap((level) => {
      const id = text(level.id);
      const saved = currentByLevel.get(id);
      const draft = drafts[id];
      if (!saved && !draft?.enabled) return [];
      return [{
        school_level_id: id,
        coefficient: Number(draft?.coefficient ?? saved?.coefficient ?? 1),
        maximum_score: Number(draft?.maximum_score ?? saved?.maximum_score ?? 20),
        is_required: draft?.is_required ?? Boolean(saved?.is_required ?? true),
      }];
    });
    if (!selected.length) {
      setMessage("Sélectionnez au moins un niveau scolaire.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await schoolApi.put(schoolId, `subjects/${encodeURIComponent(String(subject.id))}/levels`, { levels: selected });
      await queryClient.invalidateQueries({ queryKey: ["subject-level-settings", schoolId, subject.id] });
      setDrafts({});
      setMessage("Matière configurée pour les niveaux sélectionnés.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (currentQuery.isPending) return <p className="p-5 text-sm text-slate-500">Chargement des réglages de matière…</p>;
  if (currentQuery.isError) return <p role="alert" className="p-5 text-sm text-red-700">{currentQuery.error.message}</p>;

  return <form onSubmit={(event) => void save(event)} className="space-y-4 p-5">
    <div><h3 className="font-semibold text-slate-900">{text(subject.name)} · niveaux concernés</h3><p className="mt-1 text-sm text-slate-600">Définissez les coefficients et le barème pour chaque niveau. Les niveaux déjà configurés sont conservés.</p></div>
    <div className="space-y-3">{levels.map((level) => {
      const levelId = text(level.id);
      const saved = currentByLevel.get(levelId);
      const draft = drafts[levelId];
      const enabled = Boolean(saved) || Boolean(draft?.enabled);
      return <div key={levelId} className="grid items-end gap-3 rounded-xl border border-slate-100 p-3 sm:grid-cols-[minmax(8rem,1.4fr)_1fr_1fr_1fr]">
        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-slate-800"><input type="checkbox" checked={enabled} disabled={Boolean(saved)} onChange={(event) => setDrafts((current) => ({ ...current, [levelId]: { enabled: event.target.checked, coefficient: draft?.coefficient ?? "1", maximum_score: draft?.maximum_score ?? "20", is_required: draft?.is_required ?? true } }))}/>{text(level.name)}{saved && <span className="text-xs font-normal text-emerald-700">Déjà configuré</span>}</label>
        <label className="text-xs font-medium text-slate-600">Coefficient<input type="number" min="0.01" step="0.01" disabled={!enabled} value={draft?.coefficient ?? (text(saved?.coefficient) || "1")} onChange={(event) => setDrafts((current) => ({ ...current, [levelId]: { enabled, coefficient: event.target.value, maximum_score: draft?.maximum_score ?? (text(saved?.maximum_score) || "20"), is_required: draft?.is_required ?? Boolean(saved?.is_required ?? true) } }))} className={inputClass}/></label>
        <label className="text-xs font-medium text-slate-600">Note maximale<input type="number" min="0.01" step="0.01" disabled={!enabled} value={draft?.maximum_score ?? (text(saved?.maximum_score) || "20")} onChange={(event) => setDrafts((current) => ({ ...current, [levelId]: { enabled, coefficient: draft?.coefficient ?? (text(saved?.coefficient) || "1"), maximum_score: event.target.value, is_required: draft?.is_required ?? Boolean(saved?.is_required ?? true) } }))} className={inputClass}/></label>
        <label className="flex items-center gap-2 pb-2 text-xs font-medium text-slate-600"><input type="checkbox" disabled={!enabled} checked={draft?.is_required ?? Boolean(saved?.is_required ?? true)} onChange={(event) => setDrafts((current) => ({ ...current, [levelId]: { enabled, coefficient: draft?.coefficient ?? (text(saved?.coefficient) || "1"), maximum_score: draft?.maximum_score ?? (text(saved?.maximum_score) || "20"), is_required: event.target.checked } }))}/>Matière obligatoire</label>
      </div>;
    })}</div>
    {message && <p role="status" className="text-sm text-blue-800">{message}</p>}
    <button disabled={busy || levels.length === 0} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Enregistrement…" : "Enregistrer les niveaux de la matière"}</button>
  </form>;
}

export function AcademicStructureWorkspace({ initialTab = "levels" }: { initialTab?: "levels" | "subjects" }) {
  const school = useAppSelector((state) => state.tenant.active);
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(initialTab);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectDescription, setSubjectDescription] = useState("");
  const [message, setMessage] = useState("");
  const [busyCycle, setBusyCycle] = useState("");
  const levelsQuery = useQuery({
    queryKey: ["school-academic-levels", school?.id], enabled: Boolean(school?.id),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "levels")),
  });
  const subjectsQuery = useQuery({
    queryKey: ["school-subject-catalog", school?.id], enabled: Boolean(school?.id),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "subjects")),
  });
  const allLevels = levelsQuery.data ?? [];
  const levels = allLevels.filter((level) => level.is_active !== false).sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
  const subjects = subjectsQuery.data ?? [];
  const selectedSubject = subjects.find((subject) => text(subject.id) === selectedSubjectId);
  const canCreateLevels = can("schools.update");
  const canManageSubjects = can("subjects.manage");
  const activeLevelsQueryError = levelsQuery.error ?? subjectsQuery.error;

  async function addCycle(cycle: typeof cycles[number]) {
    if (!school) return;
    setBusyCycle(cycle.name);
    setMessage("");
    try {
      const missing = cycle.levels.filter((name) => !allLevels.some((level) => text(level.name).toLocaleLowerCase("fr-FR") === name.toLocaleLowerCase("fr-FR")));
      for (const name of missing) {
        await schoolApi.post(school.id, "levels", {
          cycle: cycle.name,
          name,
          code: name.toUpperCase().replaceAll("è", "e").replaceAll("é", "e"),
          position: cycle.levels.indexOf(name) + 1,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["school-academic-levels", school.id] });
      setMessage(missing.length ? `${missing.length} niveau(x) ajouté(s) pour ${cycle.name}.` : `Tous les niveaux de ${cycle.name} existent déjà.`);
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: ["school-academic-levels", school.id] });
      setMessage(errorMessage(error));
    } finally {
      setBusyCycle("");
    }
  }

  async function createSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!school) return;
    setBusyCycle("subject");
    setMessage("");
    try {
      const created = await schoolApi.post<Row>(school.id, "subjects", { name: subjectName, code: subjectCode, description: subjectDescription || null });
      await queryClient.invalidateQueries({ queryKey: ["school-subject-catalog", school.id] });
      setSelectedSubjectId(text(created.id));
      setSubjectName("");
      setSubjectCode("");
      setSubjectDescription("");
      setTab("subjects");
      setMessage("Matière créée. Configurez maintenant les niveaux où elle est enseignée.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyCycle("");
    }
  }

  return <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
    <header><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">Configuration pédagogique</p><h1 className="mt-2 text-3xl font-semibold text-slate-900">Cycles, niveaux et matières</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">L’administrateur configure d’abord les cycles et les matières de l’école. L’affectation des enseignants aux classes se fait ensuite séparément dans les classes.</p></header>
    {message && <p role="status" className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900">{message}</p>}
    {activeLevelsQueryError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{errorMessage(activeLevelsQueryError)}</p>}
    <nav className="flex flex-wrap gap-2" aria-label="Configuration des études"><button onClick={() => setTab("levels")} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "levels" ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Cycles et niveaux</button><button onClick={() => setTab("subjects")} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "subjects" ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>Matières</button></nav>

    {tab === "levels" ? <div className="space-y-5">{cycles.map((cycle) => {
      const cycleLevels = allLevels.filter((level) => cycle.levels.some((name) => name.toLocaleLowerCase("fr-FR") === text(level.name).toLocaleLowerCase("fr-FR")));
      return <section key={cycle.name} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-slate-900">{cycle.name}</h2><p className="mt-1 text-sm text-slate-600">{cycle.levels.join(" · ")}</p></div>{canCreateLevels && <button disabled={Boolean(busyCycle) || levelsQuery.isPending} onClick={() => void addCycle(cycle)} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyCycle === cycle.name ? "Ajout en cours…" : "Ajouter les niveaux manquants"}</button>}</div><ol className="mt-4 flex flex-wrap gap-2">{cycle.levels.map((name) => { const level = cycleLevels.find((item) => text(item.name).toLocaleLowerCase("fr-FR") === name.toLocaleLowerCase("fr-FR")); const exists = Boolean(level); return <li key={name} className={`rounded-lg px-3 py-2 text-sm ${level?.is_active === false ? "bg-amber-50 font-medium text-amber-800" : exists ? "bg-emerald-50 font-medium text-emerald-800" : "bg-slate-100 text-slate-500"}`}>{name}{level?.is_active === false ? " · inactif" : exists ? " · créé" : " · à créer"}</li>; })}</ol></section>;
    })}{!canCreateLevels && <p className="text-sm text-slate-500">La création des cycles et niveaux est réservée à l’administrateur de l’école.</p>}</div> : <div className="space-y-5">
      {canManageSubjects && <form onSubmit={(event) => void createSubject(event)} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="text-lg font-semibold text-slate-900">Ajouter une matière au catalogue de l’école</h2><p className="mt-1 text-sm text-slate-600">Cette étape crée la matière ; son association avec une classe et un enseignant sera faite plus tard.</p></div><label className="text-sm font-medium text-slate-700">Nom<input required value={subjectName} onChange={(event) => setSubjectName(event.target.value)} className={inputClass} placeholder="Mathématiques"/></label><label className="text-sm font-medium text-slate-700">Code<input required value={subjectCode} onChange={(event) => setSubjectCode(event.target.value.toUpperCase())} className={inputClass} placeholder="MATH"/></label><label className="text-sm font-medium text-slate-700 sm:col-span-2">Description pédagogique<textarea value={subjectDescription} onChange={(event) => setSubjectDescription(event.target.value)} className={inputClass} rows={2} placeholder="Objectifs ou repères de la matière"/></label><button disabled={busyCycle === "subject"} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyCycle === "subject" ? "Création…" : "Ajouter la matière"}</button></form>}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><header className="border-b border-slate-100 p-5"><h2 className="text-lg font-semibold text-slate-900">Matières et niveaux concernés</h2><p className="mt-1 text-sm text-slate-600">Choisissez une matière pour régler son coefficient et son barème par niveau.</p></header><div className="grid gap-4 p-5 sm:grid-cols-[minmax(15rem,1fr)_2fr]"><label className="text-sm font-medium text-slate-700">Matière<select value={selectedSubjectId} onChange={(event) => setSelectedSubjectId(event.target.value)} className={inputClass}><option value="">Choisir une matière…</option>{subjects.map((subject) => <option key={text(subject.id)} value={text(subject.id)}>{text(subject.name)} · {text(subject.code)}</option>)}</select></label><p className="self-center text-sm text-slate-600">Les réglages de niveau permettent ensuite d’affecter la matière aux classes du niveau et de calculer les moyennes/bulletins.</p></div>{canManageSubjects && selectedSubject && levels.length > 0 && school && <SubjectLevelSettings key={text(selectedSubject.id)} schoolId={school.id} subject={selectedSubject} levels={levels} />}{!levels.length && <p className="px-5 pb-5 text-sm text-amber-700">Créez d’abord les niveaux scolaires avant de configurer les matières.</p>}{!canManageSubjects && <p className="px-5 pb-5 text-sm text-slate-500">La modification du catalogue des matières est réservée au personnel autorisé.</p>}</section>
      <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5"><h2 className="font-semibold text-blue-950">Étape suivante : affecter les enseignants</h2><p className="mt-1 text-sm text-blue-900">Après avoir défini les matières et leurs niveaux, allez dans <strong>Emplois du temps</strong> pour choisir une classe, associer chaque matière à un enseignant, puis préparer et publier l’emploi du temps.</p></section>
    </div>}
  </main>;
}
