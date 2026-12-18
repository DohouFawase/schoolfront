"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

type Row = Record<string, unknown>;
type SubjectLevelDraft = {
  enabled: boolean;
  coefficient: string;
  maximum_score: string;
  is_required: boolean;
};

const cycles = [
  {
    name: "Primaire",
    levels: ["CI", "CP", "CE1", "CE2", "CM1", "CM2"],
    usesCoefficient: false,
  },
  {
    name: "Secondaire",
    levels: ["6e", "5e", "4e", "3e"],
    usesCoefficient: true,
  },
  {
    name: "Lycée",
    levels: ["2nde", "1ère", "Terminale"],
    usesCoefficient: true,
  },
];

const subjectSuggestions: Record<
  string,
  { code: string; name: string; description?: string; series?: string[] }[]
> = {
  Primaire: [
    {
      code: "FR",
      name: "Français",
      description:
        "Lecture, grammaire, conjugaison, orthographe et expression écrite.",
    },
    {
      code: "MATH",
      name: "Mathématiques",
      description: "Numération, calcul, géométrie et mesures.",
    },
    {
      code: "EST",
      name: "Éducation scientifique et technologique",
      description: "Sciences, observation et technologie.",
    },
    {
      code: "ES",
      name: "Éducation sociale",
      description: "Histoire, géographie, éducation civique et morale.",
    },
    {
      code: "EA",
      name: "Éducation artistique",
      description: "Dessin, chant et activités manuelles.",
    },
    {
      code: "EPS",
      name: "Éducation physique et sportive",
      description: "Activités et exercices physiques.",
    },
  ],
  Secondaire: [
    { code: "FR", name: "Français" },
    { code: "MATH", name: "Mathématiques" },
    { code: "ANG", name: "Anglais" },
    { code: "HG", name: "Histoire-Géographie" },
    { code: "SVT", name: "Sciences de la Vie et de la Terre" },
    { code: "PCT", name: "Physique-Chimie-Technologie" },
    { code: "ECM", name: "Éducation civique et morale" },
    { code: "EPS", name: "Éducation physique et sportive" },
  ],
  Lycée: [
    { code: "FR", name: "Français" },
    { code: "PHILO", name: "Philosophie" },
    { code: "ANG", name: "Anglais" },
    {
      code: "LV2",
      name: "Deuxième langue vivante (Allemand ou Espagnol)",
      series: ["A1", "A2", "B"],
    },
    { code: "MATH", name: "Mathématiques" },
    { code: "HG", name: "Histoire-Géographie" },
    { code: "SVT", name: "Sciences de la Vie et de la Terre" },
    { code: "PCT", name: "Physique-Chimie-Technologie" },
    { code: "ECO", name: "Économie", series: ["B"] },
    { code: "EPS", name: "Éducation physique et sportive" },
  ],
};

function isPrimaryLevel(level: Row): boolean {
  const cycle = text(level.cycle).toLocaleLowerCase("fr-FR");
  const name = text(level.name).toLocaleUpperCase("fr-FR");
  return (
    cycle.includes("prim") ||
    (cycle.includes("premier") &&
      ["CI", "CP", "CE1", "CE2", "CM1", "CM2"].includes(name))
  );
}

function isLyceeLevel(level: Row): boolean {
  const cycle = text(level.cycle).toLocaleLowerCase("fr-FR");
  const name = text(level.name).toLocaleLowerCase("fr-FR");
  return (
    cycle.includes("lyc") ||
    ["2nde", "seconde", "1ère", "première", "terminale"].includes(name)
  );
}

function cycleCategory(level: Row): string {
  if (isPrimaryLevel(level)) return "Primaire";
  if (isLyceeLevel(level)) return "Lycée";
  const cycle = text(level.cycle).toLocaleLowerCase("fr-FR");
  const name = text(level.name).toLocaleLowerCase("fr-FR");
  if (cycle.includes("second") || ["6e", "5e", "4e", "3e"].includes(name))
    return "Secondaire";
  return "Autres cycles";
}

function subjectSuggestionsForCycle(cycle: string) {
  return subjectSuggestions[cycle] ?? [];
}

function BulkCycleSubjectConfigurator({
  schoolId,
  levels,
  subjects,
  series,
  onSaved,
}: {
  schoolId: string | number;
  levels: Row[];
  subjects: Row[];
  series: Row[];
  onSaved: () => Promise<void>;
}) {
  const [cycle, setCycle] = useState("");
  const [selectedLevelIds, setSelectedLevelIds] = useState<string[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const cycleLevels = levels.filter((level) => cycleCategory(level) === cycle);
  const suggestions = subjectSuggestionsForCycle(cycle);

  function selectCycle(nextCycle: string) {
    setCycle(nextCycle);
    setSelectedLevelIds(
      levels
        .filter((level) => cycleCategory(level) === nextCycle)
        .map((level) => text(level.id)),
    );
    setSelectedCodes(
      subjectSuggestionsForCycle(nextCycle).map((subject) => subject.code),
    );
    setMessage("");
  }

  async function applyCurriculum(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cycle || !selectedLevelIds.length || !selectedCodes.length) {
      setMessage("Choisissez un cycle, au moins un niveau et une matière.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const selectedSuggestions = suggestions.filter((subject) =>
        selectedCodes.includes(subject.code),
      );
      for (const suggestion of selectedSuggestions) {
        const existing = subjects.find(
          (subject) => text(subject.code).toUpperCase() === suggestion.code,
        );
        const subject =
          existing ??
          (await schoolApi.post<Row>(schoolId, "subjects", {
            name: suggestion.name,
            code: suggestion.code,
            description: suggestion.description ?? null,
          }));
        const assignments = cycleLevels
          .filter((level) => selectedLevelIds.includes(text(level.id)))
          .flatMap((level) => {
            if (!isLyceeLevel(level)) {
              return [
                {
                  school_level_id: text(level.id),
                  coefficient: 1,
                  maximum_score: 20,
                  is_required: true,
                },
              ];
            }
            return series
              .filter(
                (item) =>
                  text(item.school_level_id) === text(level.id) &&
                  item.is_active !== false,
              )
              .filter(
                (item) =>
                  !suggestion.series ||
                  suggestion.series.includes(text(item.code).toUpperCase()),
              )
              .map((item) => ({
                school_level_id: text(level.id),
                school_series_id: text(item.id),
                coefficient: 1,
                maximum_score: 20,
                is_required: true,
              }));
          });
        if (assignments.length) {
          await schoolApi.put(
            schoolId,
            `subjects/${encodeURIComponent(text(subject.id))}/levels`,
            { levels: assignments },
          );
        }
      }
      await onSaved();
      setMessage(
        "Les matières sélectionnées ont été associées aux niveaux choisis. Les classes de ces niveaux en bénéficieront.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (!levels.length) return null;

  return (
    <form
      onSubmit={(event) => void applyCurriculum(event)}
      className="space-y-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-5"
    >
      <div>
        <h3 className="font-semibold text-slate-900">
          Configurer plusieurs matières par cycle
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Choisissez un cycle pour sélectionner ses niveaux et les matières à
          leur associer. Les classes créées dans ces niveaux pourront ensuite
          utiliser ces matières.
        </p>
      </div>
      <label className="block text-sm font-medium text-slate-700">
        Cycle
        <select
          value={cycle}
          onChange={(event) => selectCycle(event.target.value)}
          className={inputClass}
        >
          <option value="">Choisir un cycle…</option>
          {["Primaire", "Secondaire", "Lycée"]
            .filter((name) =>
              levels.some((level) => cycleCategory(level) === name),
            )
            .map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
        </select>
      </label>
      {cycle && (
        <>
          <fieldset>
            <legend className="text-sm font-semibold text-slate-700">
              Niveaux du cycle
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {cycleLevels.map((level) => {
                const id = text(level.id);
                const selected = selectedLevelIds.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${selected ? "border-blue-300 bg-white text-blue-900" : "border-slate-200 bg-slate-50 text-slate-600"}`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(event) =>
                        setSelectedLevelIds((current) =>
                          event.target.checked
                            ? [...current, id]
                            : current.filter((item) => item !== id),
                        )
                      }
                    />
                    {text(level.name)}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold text-slate-700">
              Matières à associer
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {suggestions.map((subject) => {
                const selected = selectedCodes.includes(subject.code);
                return (
                  <label
                    key={subject.code}
                    className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm"
                  >
                    <input
                      className="mt-0.5"
                      type="checkbox"
                      checked={selected}
                      onChange={(event) =>
                        setSelectedCodes((current) =>
                          event.target.checked
                            ? [...current, subject.code]
                            : current.filter((code) => code !== subject.code),
                        )
                      }
                    />
                    <span>
                      <span className="font-medium text-slate-800">
                        {subject.name}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">
                        {subject.code}
                        {subject.series
                          ? ` · séries ${subject.series.join(", ")}`
                          : ""}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {cycle === "Lycée" && (
            <p className="text-xs text-slate-600">
              Au lycée, l’association est faite série par série. LV2 est
              proposée pour A1, A2 et B ; Économie pour B.
            </p>
          )}
        </>
      )}
      {message && (
        <p role="status" className="text-sm text-blue-900">
          {message}
        </p>
      )}
      <button
        disabled={
          busy || !cycle || !selectedLevelIds.length || !selectedCodes.length
        }
        className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Association en cours…" : "Associer les matières sélectionnées"}
      </button>
    </form>
  );
}

function rows(value: unknown): Row[] {
  if (Array.isArray(value))
    return value.filter(
      (row): row is Row => Boolean(row) && typeof row === "object",
    );
  if (value && typeof value === "object") return rows((value as Row).data);
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";

function SubjectLevelSettings({
  schoolId,
  subject,
  levels,
  series,
  onSaved,
}: {
  schoolId: string | number;
  subject: Row;
  levels: Row[];
  series: Row[];
  onSaved: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, SubjectLevelDraft>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [cycleFilter, setCycleFilter] = useState("");
  const currentQuery = useQuery({
    queryKey: ["subject-level-settings", schoolId, subject.id],
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          schoolId,
          `subjects/${encodeURIComponent(String(subject.id))}/levels`,
        ),
      ),
  });
  const currentLevels = currentQuery.data ?? [];
  const settingKey = (levelId: string, seriesId = "") =>
    `${levelId}:${seriesId}`;
  const currentByLevel = new Map(
    currentLevels.map((setting) => [
      settingKey(text(setting.school_level_id), text(setting.school_series_id)),
      setting,
    ]),
  );
  const cycleGroupForLevel = (level: Row) => {
    return cycleCategory(level);
  };
  const cycleOrder = ["Primaire", "Secondaire", "Lycée", "Autres cycles"];
  const subjectCycleGroups = cycleOrder
    .map((name) => ({
      name,
      levels: levels.filter((level) => cycleGroupForLevel(level) === name),
    }))
    .filter((group) => group.levels.length > 0);
  const visibleCycleGroups = cycleFilter
    ? subjectCycleGroups.filter((group) => group.name === cycleFilter)
    : subjectCycleGroups;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = levels.flatMap((level) => {
      const id = text(level.id);
      const targets = isLyceeLevel(level)
        ? series.filter(
            (item) =>
              text(item.school_level_id) === id && item.is_active !== false,
          )
        : [null];
      return targets.flatMap((seriesItem) => {
        const seriesId = text(seriesItem?.id);
        const key = settingKey(id, seriesId);
        const saved = currentByLevel.get(key);
        const draft = drafts[key];
        if (!saved && !draft?.enabled) return [];
        return [
          {
            school_level_id: id,
            ...(seriesItem ? { school_series_id: seriesId } : {}),
            coefficient: isPrimaryLevel(level)
              ? 1
              : Number(draft?.coefficient ?? saved?.coefficient ?? 1),
            maximum_score: Number(
              draft?.maximum_score ?? saved?.maximum_score ?? 20,
            ),
            is_required:
              draft?.is_required ?? Boolean(saved?.is_required ?? true),
          },
        ];
      });
    });
    if (!selected.length) {
      setMessage("Sélectionnez au moins un niveau scolaire.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await schoolApi.put(
        schoolId,
        `subjects/${encodeURIComponent(String(subject.id))}/levels`,
        { levels: selected },
      );
      await queryClient.invalidateQueries({
        queryKey: ["subject-level-settings", schoolId, subject.id],
      });
      await onSaved();
      setDrafts({});
      setMessage("Matière configurée pour les niveaux sélectionnés.");
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  if (currentQuery.isPending)
    return (
      <p className="p-5 text-sm text-slate-500">
        Chargement des réglages de matière…
      </p>
    );
  if (currentQuery.isError)
    return (
      <p role="alert" className="p-5 text-sm text-red-700">
        {currentQuery.error.message}
      </p>
    );

  return (
    <form onSubmit={(event) => void save(event)} className="space-y-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">
            {text(subject.name)} · niveaux concernés
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Une matière primaire s’applique de CI à CM2 sans coefficient.
            Filtrez les niveaux par cycle; les coefficients restent réglables au
            secondaire et au lycée.
          </p>
        </div>
        <label className="text-xs font-semibold text-slate-600">
          Filtrer par cycle
          <select
            value={cycleFilter}
            onChange={(event) => setCycleFilter(event.target.value)}
            className="mt-1 block min-w-44 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            <option value="">Tous les cycles</option>
            {subjectCycleGroups.map((group) => (
              <option key={group.name} value={group.name}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="space-y-4">
        {visibleCycleGroups.map((group) => (
          <section
            key={group.name}
            className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/50 p-4"
          >
            <h4 className="text-sm font-bold uppercase tracking-wide text-blue-900">
              Cycle {group.name}
            </h4>
            {group.levels.map((level) => {
              const levelId = text(level.id);
              const levelSeries: (Row | null)[] = isLyceeLevel(level)
                ? series.filter(
                    (item) =>
                      text(item.school_level_id) === levelId &&
                      item.is_active !== false,
                  )
                : [null];
              return (
                <section
                  key={levelId}
                  className="space-y-3 rounded-xl border border-slate-200 p-3"
                >
                  <h4 className="font-semibold text-slate-800">
                    {text(level.name)}
                    {isLyceeLevel(level) ? " · réglage par série" : ""}
                  </h4>
                  {isLyceeLevel(level) && levelSeries.length === 0 && (
                    <p className="text-sm text-amber-800">
                      Aucune série active n’est configurée pour ce niveau.
                      Ajoutez d’abord les séries dans la configuration des
                      niveaux.
                    </p>
                  )}
                  {levelSeries.map((seriesItem) => {
                    const seriesId = text(seriesItem?.id);
                    const key = settingKey(levelId, seriesId);
                    const saved = currentByLevel.get(key);
                    const draft = drafts[key];
                    const enabled = Boolean(saved) || Boolean(draft?.enabled);
                    const updateDraft = (changes: Partial<SubjectLevelDraft>) =>
                      setDrafts((current) => ({
                        ...current,
                        [key]: {
                          enabled,
                          coefficient:
                            draft?.coefficient ??
                            (text(saved?.coefficient) || "1"),
                          maximum_score:
                            draft?.maximum_score ??
                            (text(saved?.maximum_score) || "20"),
                          is_required:
                            draft?.is_required ??
                            Boolean(saved?.is_required ?? true),
                          ...changes,
                        },
                      }));
                    return (
                      <div
                        key={key}
                        className="grid items-end gap-3 rounded-xl border border-slate-100 p-3 sm:grid-cols-[minmax(8rem,1.4fr)_1fr_1fr_1fr]"
                      >
                        <label className="flex items-center gap-2 pb-2 text-sm font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={enabled}
                            disabled={Boolean(saved)}
                            onChange={(event) =>
                              setDrafts((current) => ({
                                ...current,
                                [key]: {
                                  enabled: event.target.checked,
                                  coefficient:
                                    draft?.coefficient ??
                                    (text(saved?.coefficient) || "1"),
                                  maximum_score:
                                    draft?.maximum_score ??
                                    (text(saved?.maximum_score) || "20"),
                                  is_required:
                                    draft?.is_required ??
                                    Boolean(saved?.is_required ?? true),
                                },
                              }))
                            }
                          />
                          {seriesItem
                            ? text(seriesItem.name)
                            : text(level.name)}
                          {saved && (
                            <span className="text-xs font-normal text-emerald-700">
                              Déjà configuré
                            </span>
                          )}
                        </label>
                        {isPrimaryLevel(level) ? (
                          <p className="pb-2 text-xs text-slate-500">
                            Coefficient non utilisé au primaire
                          </p>
                        ) : (
                          <label className="text-xs font-medium text-slate-600">
                            Coefficient
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              disabled={!enabled}
                              value={
                                draft?.coefficient ??
                                (text(saved?.coefficient) || "1")
                              }
                              onChange={(event) =>
                                updateDraft({ coefficient: event.target.value })
                              }
                              className={inputClass}
                            />
                          </label>
                        )}
                        <label className="text-xs font-medium text-slate-600">
                          Note maximale
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            disabled={!enabled}
                            value={
                              draft?.maximum_score ??
                              (text(saved?.maximum_score) || "20")
                            }
                            onChange={(event) =>
                              updateDraft({ maximum_score: event.target.value })
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="flex items-center gap-2 pb-2 text-xs font-medium text-slate-600">
                          <input
                            type="checkbox"
                            disabled={!enabled}
                            checked={
                              draft?.is_required ??
                              Boolean(saved?.is_required ?? true)
                            }
                            onChange={(event) =>
                              updateDraft({ is_required: event.target.checked })
                            }
                          />
                          Matière obligatoire
                        </label>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </section>
        ))}
      </div>
      {message && (
        <p role="status" className="text-sm text-blue-800">
          {message}
        </p>
      )}
      <button
        disabled={busy || levels.length === 0}
        className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? "Enregistrement…" : "Enregistrer les niveaux de la matière"}
      </button>
    </form>
  );
}

export function AcademicStructureWorkspace({
  initialTab = "levels",
}: {
  initialTab?: "levels" | "subjects";
}) {
  const school = useAppSelector((state) => state.tenant.active);
  const { can, hasRole } = usePermission();
  const isTeacher = hasRole("Teacher");
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(initialTab === "subjects" && isTeacher ? "levels" : initialTab);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [subjectCycleFilter, setSubjectCycleFilter] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectCode, setSubjectCode] = useState("");
  const [subjectDescription, setSubjectDescription] = useState("");
  const [subjectCycle, setSubjectCycle] = useState("");
  const [subjectLevelId, setSubjectLevelId] = useState("");
  const [subjectSeriesId, setSubjectSeriesId] = useState("");
  const [subjectCoefficient, setSubjectCoefficient] = useState("1");
  const [subjectMaximumScore, setSubjectMaximumScore] = useState("20");
  const [seriesName, setSeriesName] = useState("");
  const [seriesCode, setSeriesCode] = useState("");
  const [seriesLevelId, setSeriesLevelId] = useState("");
  const [message, setMessage] = useState("");
  const [busyCycle, setBusyCycle] = useState("");
  const levelsQuery = useQuery({
    queryKey: ["school-academic-levels", school?.id],
    enabled: Boolean(school?.id),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(school!.id, "levels")),
  });
  const subjectsQuery = useQuery({
    queryKey: ["school-subject-catalog", school?.id],
    enabled: Boolean(school?.id),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(school!.id, "subjects")),
  });
  const seriesQuery = useQuery({
    queryKey: ["school-series", school?.id],
    enabled: Boolean(school?.id),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(school!.id, "series")),
  });
  const allLevels = levelsQuery.data ?? [];
  const levels = allLevels
    .filter((level) => level.is_active !== false)
    .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
  const subjects = subjectsQuery.data ?? [];
  const subjectCreationLevels = levels.filter(
    (level) => cycleCategory(level) === subjectCycle,
  );
  const subjectCycleOptions = [
    "Primaire",
    "Secondaire",
    "Lycée",
    "Autres cycles",
  ].filter((cycle) => levels.some((level) => cycleCategory(level) === cycle));
  const selectedCreationLevel =
    subjectCycle === "Primaire"
      ? subjectCreationLevels[0]
      : subjectCreationLevels.find(
          (level) => text(level.id) === subjectLevelId,
        );
  const subjectCreationSeries =
    seriesQuery.data?.filter(
      (item) =>
        text(item.school_level_id) === subjectLevelId &&
        item.is_active !== false,
    ) ?? [];
  const cycleSubjectSuggestions = subjectSuggestions[subjectCycle] ?? [];
  const selectedSubject = subjects.find(
    (subject) => text(subject.id) === selectedSubjectId,
  );
  const visibleSubjects = subjects.filter((subject) => {
    const nameMatches = `${text(subject.name)} ${text(subject.code)}`
      .toLocaleLowerCase("fr-FR")
      .includes(subjectSearch.toLocaleLowerCase("fr-FR"));
    const settings = Array.isArray(subject.levels)
      ? (subject.levels as Row[])
      : [];
    const cycleMatches =
      !subjectCycleFilter ||
      settings.some((setting) =>
        cycleCategory({ cycle: setting.cycle, name: setting.level })
          .toLocaleLowerCase("fr-FR")
          .includes(subjectCycleFilter.toLocaleLowerCase("fr-FR")),
      );
    return nameMatches && cycleMatches;
  });
  const canCreateLevels = can("schools.update");
  const canManageSubjects = can("subjects.manage");
  const activeLevelsQueryError =
    levelsQuery.error ?? subjectsQuery.error ?? seriesQuery.error;

  async function addCycle(cycle: (typeof cycles)[number]) {
    if (!school) return;
    setBusyCycle(cycle.name);
    setMessage("");
    try {
      const missing = cycle.levels.filter(
        (name) =>
          !allLevels.some(
            (level) =>
              text(level.name).toLocaleLowerCase("fr-FR") ===
              name.toLocaleLowerCase("fr-FR"),
          ),
      );
      for (const name of missing) {
        await schoolApi.post(school.id, "levels", {
          cycle: cycle.name,
          name,
          code: name.toUpperCase().replaceAll("è", "e").replaceAll("é", "e"),
          position: cycle.levels.indexOf(name) + 1,
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["school-academic-levels", school.id],
      });
      setMessage(
        missing.length
          ? `${missing.length} niveau(x) ajouté(s) pour ${cycle.name}.`
          : `Tous les niveaux de ${cycle.name} existent déjà.`,
      );
    } catch (error) {
      await queryClient.invalidateQueries({
        queryKey: ["school-academic-levels", school.id],
      });
      setMessage(errorMessage(error));
    } finally {
      setBusyCycle("");
    }
  }

  async function createSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!school) return;
    if (!selectedCreationLevel) {
      setMessage(
        "Choisissez le cycle et le niveau concernés par cette matière.",
      );
      return;
    }
    if (
      isLyceeLevel(selectedCreationLevel) &&
      !subjectCreationSeries.some((item) => text(item.id) === subjectSeriesId)
    ) {
      setMessage("Choisissez une série du lycée pour cette matière.");
      return;
    }
    setBusyCycle("subject");
    setMessage("");
    try {
      const existingSubject = subjects.find(
        (subject) =>
          text(subject.code).toLocaleUpperCase("fr-FR") ===
          subjectCode.trim().toLocaleUpperCase("fr-FR"),
      );
      const created =
        existingSubject ??
        (await schoolApi.post<Row>(school.id, "subjects", {
          name: subjectName,
          code: subjectCode,
          description: subjectDescription || null,
        }));
      await schoolApi.put(
        school.id,
        `subjects/${encodeURIComponent(text(created.id))}/levels`,
        {
          levels: (subjectCycle === "Primaire"
            ? subjectCreationLevels
            : [selectedCreationLevel]
          ).map((level) => ({
            school_level_id: text(level?.id),
            ...(isLyceeLevel(level ?? {})
              ? { school_series_id: subjectSeriesId }
              : {}),
            coefficient: isPrimaryLevel(level ?? {})
              ? 1
              : Number(subjectCoefficient),
            maximum_score: Number(subjectMaximumScore),
            is_required: true,
          })),
        },
      );
      await queryClient.invalidateQueries({
        queryKey: ["school-subject-catalog", school.id],
      });
      setSelectedSubjectId(text(created.id));
      setSubjectName("");
      setSubjectCode("");
      setSubjectDescription("");
      setSubjectCycle("");
      setSubjectLevelId("");
      setSubjectSeriesId("");
      setTab("subjects");
      setMessage(
        "Matière créée et associée au cycle, au niveau et, au lycée, à la série sélectionnée.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyCycle("");
    }
  }

  async function createSeries(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!school || !seriesLevelId) return;
    setBusyCycle("series");
    setMessage("");
    try {
      await schoolApi.post(school.id, "series", {
        school_level_id: seriesLevelId,
        name: seriesName,
        code: seriesCode.toUpperCase(),
      });
      await queryClient.invalidateQueries({
        queryKey: ["school-series", school.id],
      });
      setSeriesName("");
      setSeriesCode("");
      setMessage(
        "Série ajoutée. Vous pouvez maintenant configurer les matières concernées pour cette série.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusyCycle("");
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
          Configuration pédagogique
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Cycles, niveaux et matières
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          L’administrateur configure d’abord les cycles et les matières de
          l’école. L’affectation des enseignants aux classes se fait ensuite
          séparément dans les classes.
        </p>
      </header>
      {message && (
        <p
          role="status"
          className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900"
        >
          {message}
        </p>
      )}
      {activeLevelsQueryError && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMessage(activeLevelsQueryError)}
        </p>
      )}
      <nav
        className="flex flex-wrap gap-2"
        aria-label="Configuration des études"
      >
        <button
          onClick={() => setTab("levels")}
          className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "levels" ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
        >
          Cycles et niveaux
        </button>
        {!isTeacher && (
          <button
            onClick={() => setTab("subjects")}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "subjects" ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
          >
            Matières
          </button>
        )}
      </nav>

      {tab === "levels" ? (
        <div className="space-y-5">
          {cycles.map((cycle) => {
            const cycleLevels = allLevels.filter((level) =>
              cycle.levels.some(
                (name) =>
                  name.toLocaleLowerCase("fr-FR") ===
                  text(level.name).toLocaleLowerCase("fr-FR"),
              ),
            );
            return (
              <section
                key={cycle.name}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {cycle.name}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {cycle.levels.join(" · ")}
                    </p>
                  </div>
                  {canCreateLevels && (
                    <button
                      disabled={Boolean(busyCycle) || levelsQuery.isPending}
                      onClick={() => void addCycle(cycle)}
                      className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busyCycle === cycle.name
                        ? "Ajout en cours…"
                        : "Ajouter les niveaux manquants"}
                    </button>
                  )}
                </div>
                <ol className="mt-4 flex flex-wrap gap-2">
                  {cycle.levels.map((name) => {
                    const level = cycleLevels.find(
                      (item) =>
                        text(item.name).toLocaleLowerCase("fr-FR") ===
                        name.toLocaleLowerCase("fr-FR"),
                    );
                    const exists = Boolean(level);
                    return (
                      <li
                        key={name}
                        className={`rounded-lg px-3 py-2 text-sm ${level?.is_active === false ? "bg-amber-50 font-medium text-amber-800" : exists ? "bg-emerald-50 font-medium text-emerald-800" : "bg-slate-100 text-slate-500"}`}
                      >
                        {name}
                        {level?.is_active === false
                          ? " · inactif"
                          : exists
                            ? " · créé"
                            : " · à créer"}
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
          {canCreateLevels && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900">Séries du lycée</h2>
              <p className="mt-1 text-sm text-slate-600">
                Créez les séries pour chaque niveau du lycée. Elles serviront à
                choisir les matières et coefficients propres aux classes de
                cette série.
              </p>
              <form
                onSubmit={(event) => void createSeries(event)}
                className="mt-4 grid gap-3 sm:grid-cols-4"
              >
                <label className="text-sm font-medium text-slate-700">
                  Niveau
                  <select
                    required
                    value={seriesLevelId}
                    onChange={(event) => setSeriesLevelId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Choisir un niveau du lycée…</option>
                    {allLevels.filter(isLyceeLevel).map((level) => (
                      <option key={text(level.id)} value={text(level.id)}>
                        {text(level.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Nom de la série
                  <input
                    required
                    maxLength={50}
                    value={seriesName}
                    onChange={(event) => setSeriesName(event.target.value)}
                    className={inputClass}
                    placeholder="Série C"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Code
                  <input
                    required
                    maxLength={30}
                    value={seriesCode}
                    onChange={(event) => setSeriesCode(event.target.value)}
                    className={inputClass}
                    placeholder="C"
                  />
                </label>
                <button
                  disabled={
                    busyCycle === "series" || !allLevels.some(isLyceeLevel)
                  }
                  className="self-end rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {busyCycle === "series" ? "Ajout…" : "Ajouter la série"}
                </button>
              </form>
              {seriesQuery.data?.length ? (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {seriesQuery.data.map((series) => (
                    <li
                      key={text(series.id)}
                      className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900"
                    >
                      {text(series.name)} ·{" "}
                      {text((series.school_level as Row | undefined)?.name)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          )}
          {!canCreateLevels && (
            <p className="text-sm text-slate-500">
              La création des cycles et niveaux est réservée à l’administrateur
              de l’école.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {canManageSubjects && (
            <details className="rounded-2xl border border-slate-200 bg-white p-5">
              <summary className="cursor-pointer list-none font-semibold text-slate-900">
                Ajouter une matière
                <span className="ml-2 text-sm font-normal text-slate-500">
                  · ouvrir le formulaire
                </span>
              </summary>
            <form
              onSubmit={(event) => void createSubject(event)}
              className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <h2 className="text-lg font-semibold text-slate-900">
                  Ajouter une matière par cycle
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Choisissez le cycle et le niveau concernés. Pour le lycée,
                  choisissez aussi la série; la matière sera immédiatement
                  configurée pour cette série.
                </p>
              </div>
              <label className="text-sm font-medium text-slate-700">
                Cycle
                <select
                  required
                  value={subjectCycle}
                  onChange={(event) => {
                    setSubjectCycle(event.target.value);
                    setSubjectLevelId("");
                    setSubjectSeriesId("");
                  }}
                  className={inputClass}
                >
                  <option value="">Choisir un cycle…</option>
                  {subjectCycleOptions.map((cycle) => (
                    <option key={cycle} value={cycle}>
                      {cycle}
                    </option>
                  ))}
                </select>
              </label>
              {subjectCycle === "Primaire" ? (
                <p className="self-center rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                  Cette matière sera associée automatiquement à tous les
                  niveaux, de CI à CM2.
                </p>
              ) : (
                <label className="text-sm font-medium text-slate-700">
                  Niveau
                  <select
                    required
                    disabled={!subjectCycle}
                    value={subjectLevelId}
                    onChange={(event) => {
                      setSubjectLevelId(event.target.value);
                      setSubjectSeriesId("");
                    }}
                    className={inputClass}
                  >
                    <option value="">Choisir un niveau…</option>
                    {subjectCreationLevels.map((level) => (
                      <option key={text(level.id)} value={text(level.id)}>
                        {text(level.name)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {isLyceeLevel(selectedCreationLevel ?? {}) && (
                <label className="text-sm font-medium text-slate-700">
                  Série
                  <select
                    required
                    value={subjectSeriesId}
                    onChange={(event) => setSubjectSeriesId(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Choisir une série…</option>
                    {subjectCreationSeries.map((series) => (
                      <option key={text(series.id)} value={text(series.id)}>
                        {text(series.name)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {cycleSubjectSuggestions.length > 0 && (
                <fieldset className="sm:col-span-2">
                  <legend className="text-sm font-semibold text-slate-700">
                    Matières proposées pour le cycle {subjectCycle}
                  </legend>
                  <p className="mt-1 text-xs text-slate-500">
                    Sélectionnez une matière pour remplir son nom, son code et
                    sa description. Vous pouvez aussi saisir une matière
                    personnalisée.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {cycleSubjectSuggestions.map((suggestion) => (
                      <button
                        key={suggestion.code}
                        type="button"
                        onClick={() => {
                          setSubjectName(suggestion.name);
                          setSubjectCode(suggestion.code);
                          setSubjectDescription(suggestion.description ?? "");
                        }}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${subjectCode === suggestion.code ? "border-blue-700 bg-blue-100 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"}`}
                      >
                        {suggestion.name} · {suggestion.code}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <label className="text-sm font-medium text-slate-700">
                Nom
                <input
                  required
                  value={subjectName}
                  onChange={(event) => setSubjectName(event.target.value)}
                  className={inputClass}
                  placeholder="Mathématiques"
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Code
                <input
                  required
                  value={subjectCode}
                  onChange={(event) =>
                    setSubjectCode(event.target.value.toUpperCase())
                  }
                  className={inputClass}
                  placeholder="MATH"
                />
              </label>
              {!isPrimaryLevel(selectedCreationLevel ?? {}) && (
                <label className="text-sm font-medium text-slate-700">
                  Coefficient
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={subjectCoefficient}
                    onChange={(event) =>
                      setSubjectCoefficient(event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
              )}
              <label className="text-sm font-medium text-slate-700">
                Note maximale
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={subjectMaximumScore}
                  onChange={(event) =>
                    setSubjectMaximumScore(event.target.value)
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Description pédagogique
                <textarea
                  value={subjectDescription}
                  onChange={(event) =>
                    setSubjectDescription(event.target.value)
                  }
                  className={inputClass}
                  rows={2}
                  placeholder="Objectifs ou repères de la matière"
                />
              </label>
              <button
                disabled={
                  busyCycle === "subject" ||
                  !selectedCreationLevel ||
                  (isLyceeLevel(selectedCreationLevel) && !subjectSeriesId)
                }
                className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busyCycle === "subject"
                  ? "Création…"
                  : "Ajouter la matière au cycle"}
              </button>
          </form>
            </details>
          )}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <header className="border-b border-slate-100 p-5">
              <h2 className="text-lg font-semibold text-slate-900">
                Matières et niveaux concernés
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Configurez les matières par niveau au primaire et au secondaire,
                puis par niveau et série au lycée.
              </p>
            </header>
            {canManageSubjects && school && (
              <details className="mx-5 mt-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
                <summary className="cursor-pointer list-none text-sm font-semibold text-blue-950">
                  Associer plusieurs matières à un cycle
                  <span className="ml-2 font-normal text-blue-800">
                    · configuration groupée
                  </span>
                </summary>
                <BulkCycleSubjectConfigurator
                  schoolId={school.id}
                  levels={levels}
                  subjects={subjects}
                  series={seriesQuery.data ?? []}
                  onSaved={() =>
                    queryClient.invalidateQueries({
                      queryKey: ["school-subject-catalog", school.id],
                    })
                  }
                />
              </details>
            )}
            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.5fr)]">
              <section aria-label="Catalogue des matières" className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Rechercher une matière
                    <input
                      value={subjectSearch}
                      onChange={(event) => setSubjectSearch(event.target.value)}
                      className={inputClass}
                      placeholder="Nom ou code"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    Cycle
                    <select
                      value={subjectCycleFilter}
                      onChange={(event) => setSubjectCycleFilter(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Tous les cycles</option>
                      <option value="Primaire">Primaire</option>
                      <option value="Secondaire">Collège</option>
                      <option value="Lycée">Lycée</option>
                    </select>
                  </label>
                </div>
                <p className="text-xs text-slate-500">
                  {subjects.length} matière(s) · les coefficients apparaissent sur chaque ligne.
                </p>
                <div className="max-h-[38rem] space-y-2 overflow-y-auto pr-1">
                  {visibleSubjects.map((subject) => {
                    const settings = Array.isArray(subject.levels)
                      ? (subject.levels as Row[])
                      : [];
                    const active = text(subject.id) === selectedSubjectId;
                    return (
                      <button
                        key={text(subject.id)}
                        type="button"
                        onClick={() => setSelectedSubjectId(text(subject.id))}
                        className={`block w-full rounded-xl border p-3 text-left transition ${active ? "border-blue-700 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50"}`}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="font-semibold text-slate-900">{text(subject.name)}</span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">{text(subject.code)}</span>
                        </span>
                        <span className="mt-2 flex flex-wrap gap-1.5">
                          {settings.length ? settings.map((setting, index) => (
                            <span key={`${text(setting.school_level_id)}-${text(setting.school_series_id)}-${index}`} className="rounded-md bg-white px-2 py-1 text-[11px] text-slate-700 ring-1 ring-slate-200">
                              {text(setting.level)}{text(setting.series) ? ` ${text(setting.series)}` : ""}: <strong>coef. {text(setting.coefficient)}</strong>
                            </span>
                          )) : <span className="text-xs text-amber-700">Aucun niveau configuré</span>}
                        </span>
                      </button>
                    );
                  })}
                  {!visibleSubjects.length && (
                    <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Aucune matière ne correspond à la recherche.</p>
                  )}
                </div>
              </section>
              <section className="min-w-0 rounded-xl border border-slate-100 bg-slate-50/70">
                {canManageSubjects && selectedSubject && levels.length > 0 && school ? (
                  <SubjectLevelSettings
                    key={text(selectedSubject.id)}
                    schoolId={school.id}
                    subject={selectedSubject}
                    levels={levels}
                    series={seriesQuery.data ?? []}
                    onSaved={() =>
                      queryClient.invalidateQueries({
                        queryKey: ["school-subject-catalog", school.id],
                      })
                    }
                  />
                ) : (
                  <div className="p-6">
                    <h3 className="font-semibold text-slate-900">Détails et réglages</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      Choisissez une matière dans le catalogue pour consulter ou modifier ses niveaux, coefficients et notes maximales.
                    </p>
                  </div>
                )}
              </section>
            </div>
            {!levels.length && (
              <p className="px-5 pb-5 text-sm text-amber-700">
                Créez d’abord les niveaux scolaires avant de configurer les
                matières.
              </p>
            )}
            {!canManageSubjects && (
              <p className="px-5 pb-5 text-sm text-slate-500">
                La modification du catalogue des matières est réservée au
                personnel autorisé.
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
