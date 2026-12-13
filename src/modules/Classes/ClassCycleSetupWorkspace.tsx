"use client";

import { useState } from "react";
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

export function ClassCycleSetupWorkspace() {
  const school = useAppSelector((state) => state.tenant.active);
  const { can } = usePermission();
  const queryClient = useQueryClient();
  const [busyCycle, setBusyCycle] = useState("");
  const [subjectLimits, setSubjectLimits] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const yearsQuery = useQuery({
    queryKey: ["class-cycle-setup-years", school?.id],
    enabled: Boolean(school?.id),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "academic-years")),
  });
  const activeYear = yearsQuery.data?.find((year) => year.status === "active");
  const yearId = text(activeYear?.id);
  const levelsQuery = useQuery({
    queryKey: ["class-cycle-setup-levels", school?.id],
    enabled: Boolean(school?.id && can("classes.manage")),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "levels")),
  });
  const classesQuery = useQuery({
    queryKey: ["class-cycle-setup-classes", school?.id, yearId],
    enabled: Boolean(school?.id && yearId && can("classes.manage")),
    queryFn: async () => rows(await schoolApi.get<unknown>(school!.id, "classes", { academic_year_id: yearId })),
  });

  const levels = (levelsQuery.data ?? []).filter((level) => level.is_active !== false);
  const cycleGroups = [...new Set(levels.map((level) => text(level.cycle)).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, "fr"))
    .map((cycle) => ({ cycle, levels: levels.filter((level) => text(level.cycle) === cycle) }));
  const existingLevelIds = new Set((classesQuery.data ?? []).map((schoolClass) => {
    const level = schoolClass.level as Row | undefined;
    return text(schoolClass.school_level_id ?? level?.id);
  }).filter(Boolean));

  async function createCycleClasses(cycle: string, cycleLevels: Row[]) {
    if (!school || !yearId) return;
    const missing = cycleLevels.filter((level) => !existingLevelIds.has(text(level.id)));
    if (!missing.length) {
      setMessage(`Toutes les classes du cycle « ${cycle} » existent déjà pour l’année active.`);
      return;
    }
    setBusyCycle(cycle);
    setMessage("");
    try {
      for (const level of missing) {
        await schoolApi.post(school.id, "classes", {
          academic_year_id: yearId,
          school_level_id: text(level.id),
          name: text(level.name),
          subject_limit: subjectLimits[cycle] ? Number(subjectLimits[cycle]) : null,
        });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["class-cycle-setup-classes", school.id, yearId] }),
        queryClient.invalidateQueries({ queryKey: ["workspace", school.id, "classes"] }),
        queryClient.invalidateQueries({ queryKey: ["teaching-assignment-classes", school.id, yearId] }),
      ]);
      setMessage(`${missing.length} classe(s) créée(s) pour le cycle « ${cycle} ». Vous pourrez ensuite créer des sections, par exemple « 6e A », dans le formulaire classique.`);
    } catch (error) {
      await queryClient.invalidateQueries({ queryKey: ["class-cycle-setup-classes", school.id, yearId] });
      setMessage(error instanceof Error ? error.message : "Impossible de créer les classes de ce cycle.");
    } finally {
      setBusyCycle("");
    }
  }

  if (!can("classes.manage")) return null;

  return <section className="mx-auto max-w-6xl space-y-4 px-5 pt-8 sm:px-8" aria-labelledby="cycle-class-setup-title">
    <header className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
      <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">Création rapide</p>
      <h2 id="cycle-class-setup-title" className="mt-2 text-lg font-semibold text-blue-950">Créer les classes par cycle</h2>
      <p className="mt-1 text-sm leading-6 text-blue-900">Choisissez un cycle pour créer d’un coup une classe par niveau pour l’année scolaire active. Les classes déjà présentes ne seront pas recréées. Le professeur responsable n’est pas demandé.</p>
    </header>
    {message && <p role="status" className="rounded-xl bg-white p-4 text-sm text-slate-800">{message}</p>}
    {yearsQuery.isPending || levelsQuery.isPending || (yearId && classesQuery.isPending) ? <p className="rounded-xl bg-white p-4 text-sm text-slate-500">Chargement des cycles et des classes…</p>
      : yearsQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{yearsQuery.error.message}</p>
        : !activeYear ? <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Activez une année scolaire avant de créer les classes.</p>
          : levelsQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{levelsQuery.error.message}</p>
            : classesQuery.isError ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{classesQuery.error.message}</p>
              : cycleGroups.length ? <div className="grid gap-4 md:grid-cols-2">{cycleGroups.map(({ cycle, levels: cycleLevels }) => {
                const missingCount = cycleLevels.filter((level) => !existingLevelIds.has(text(level.id))).length;
                return <article key={cycle} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold text-slate-900">{cycle}</h3>
                  <p className="mt-1 text-sm text-slate-600">{cycleLevels.map((level) => text(level.name)).join(" · ")}</p>
                  <p className="mt-2 text-xs text-slate-500">{missingCount ? `${missingCount} classe(s) à créer` : "Toutes les classes sont déjà créées"}</p>
                  <label className="mt-3 block text-sm font-medium text-slate-700">Nombre de matières autorisées par classe<input type="number" min={1} max={100} value={subjectLimits[cycle] ?? ""} onChange={(event) => setSubjectLimits((current) => ({ ...current, [cycle]: event.target.value }))} placeholder="Sans limite" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"/><span className="mt-1 block text-xs font-normal text-slate-500">Ce nombre s’appliquera à chaque classe créée dans ce cycle. Laissez vide pour ne pas fixer de limite.</span></label>
                  <button type="button" disabled={Boolean(busyCycle) || missingCount === 0} onClick={() => void createCycleClasses(cycle, cycleLevels)} className="mt-4 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busyCycle === cycle ? "Création…" : `Créer les classes ${cycle.toLocaleLowerCase("fr")}`}</button>
                </article>;
              })}</div> : <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Créez d’abord les niveaux scolaires pour afficher les cycles.</p>}
  </section>;
}
