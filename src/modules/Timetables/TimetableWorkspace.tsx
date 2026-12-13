"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { schoolApi } from "@/src/core/API/school-api";
import { useAppSelector } from "@/src/store/hooks";
import { usePermission } from "@/src/core/Permissions/use-permission";

type Row = Record<string, unknown>;
type Slot = Row & {
  id: string;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  subject_id?: string;
  subject?: Row;
  room?: string | null;
};
type Timetable = Row & {
  id: string;
  name: string;
  status: string;
  slots?: Slot[];
};

function rows(value: unknown): Row[] {
  return Array.isArray(value)
    ? value.filter((row): row is Row => Boolean(row) && typeof row === "object")
    : [];
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Une erreur est survenue.";
}

const weekdays = [
  "",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
];

export function TimetableWorkspace() {
  const tenant = useAppSelector((state) => state.tenant.active);
  const { can, hasRole } = usePermission();
  const queryClient = useQueryClient();
  const [classId, setClassId] = useState("");
  const [timetableId, setTimetableId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [day, setDay] = useState("1");
  const [startsAt, setStartsAt] = useState("08:00");
  const [endsAt, setEndsAt] = useState("10:00");
  const [room, setRoom] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const isTeacher = hasRole("Teacher");
  const canManage = can("timetables.manage") && !isTeacher;
  const canPublish = can("timetables.publish") && !isTeacher;

  const ownSchedule = useQuery({
    queryKey: ["teacher-own-timetable", tenant?.id],
    enabled: Boolean(tenant?.id && isTeacher),
    queryFn: () => schoolApi.get<unknown>(tenant!.id, "teacher/timetable"),
  });
  const yearsQuery = useQuery({
    queryKey: ["timetable-years", tenant?.id],
    enabled: Boolean(tenant?.id && !isTeacher),
    queryFn: async () =>
      rows(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
  });
  const activeYear =
    yearsQuery.data?.find((year) => year.status === "active") ??
    yearsQuery.data?.[0];
  const classesQuery = useQuery({
    queryKey: ["timetable-classes", tenant?.id, activeYear?.id],
    enabled: Boolean(tenant?.id && activeYear?.id && !isTeacher),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(tenant!.id, "classes", {
          academic_year_id: String(activeYear!.id),
        }),
      ),
  });
  const selectedClass =
    classesQuery.data?.find((item) => String(item.id) === classId) ??
    classesQuery.data?.[0];
  const effectiveClassId = String(selectedClass?.id ?? "");
  const assignmentsQuery = useQuery({
    queryKey: ["class-subject-assignments", tenant?.id, effectiveClassId],
    enabled: Boolean(
      tenant?.id && effectiveClassId && canManage,
    ),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `classes/${encodeURIComponent(effectiveClassId)}/subjects`,
        ),
      ),
  });
  const timetablesQuery = useQuery({
    queryKey: ["class-timetables", tenant?.id, effectiveClassId],
    enabled: Boolean(tenant?.id && effectiveClassId),
    queryFn: async () =>
      rows(
        await schoolApi.get<unknown>(
          tenant!.id,
          `classes/${encodeURIComponent(effectiveClassId)}/timetables`,
        ),
      ) as Timetable[],
  });
  const timetable =
    timetablesQuery.data?.find((item) => item.id === timetableId) ??
    (!canManage
      ? timetablesQuery.data?.find((item) => item.status === "published")
      : undefined) ??
    timetablesQuery.data?.[0];

  async function refreshData() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["class-subject-assignments", tenant?.id, effectiveClassId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["class-timetables", tenant?.id, effectiveClassId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["teacher-own-timetable", tenant?.id],
      }),
    ]);
  }

  async function submit(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      await refreshData();
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (isTeacher) {
    const slots = rows(ownSchedule.data).sort(
      (a, b) =>
        Number(a.day_of_week) - Number(b.day_of_week) ||
        String(a.starts_at).localeCompare(String(b.starts_at)),
    );
    return (
      <main className="mx-auto max-w-6xl space-y-5 px-5 py-8 sm:px-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
            Espace enseignant
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">
            Mon emploi du temps
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Vos cours publiés, avec la classe, la matière, l’heure et la salle.
          </p>
        </header>
        {ownSchedule.isPending ? (
          <p className="rounded-xl bg-white p-5 text-sm text-slate-600">
            Chargement de votre planning…
          </p>
        ) : ownSchedule.isError ? (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-5 text-sm text-red-800"
          >
            {ownSchedule.error.message}
          </p>
        ) : slots.length === 0 ? (
          <p className="rounded-xl bg-white p-5 text-sm text-slate-600">
            Aucun cours publié ne vous est affecté pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {["Jour", "Heure", "Classe", "Matière", "Salle", "Année"].map(
                    (item) => (
                      <th key={item} className="px-4 py-3">
                        {item}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slots.map((slot) => (
                  <tr key={String(slot.id)}>
                    <td className="px-4 py-3">
                      {weekdays[Number(slot.day_of_week)] ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {String(slot.starts_at).slice(0, 5)}–
                      {String(slot.ends_at).slice(0, 5)}
                    </td>
                    <td className="px-4 py-3">
                      {String((slot.class as Row | undefined)?.name ?? "—")}
                    </td>
                    <td className="px-4 py-3">
                      {String((slot.subject as Row | undefined)?.name ?? "—")}
                    </td>
                    <td className="px-4 py-3">{String(slot.room ?? "—")}</td>
                    <td className="px-4 py-3">
                      {String(slot.academic_year ?? "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    );
  }

  const loading = yearsQuery.isPending || classesQuery.isPending;
  const error = yearsQuery.error ?? classesQuery.error;
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
          Organisation pédagogique
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Emplois du temps
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Préparez et publiez le planning hebdomadaire d’une classe.
          {canManage && <> Les associations matière-enseignant se font séparément dans <Link href="/dashboard/teaching-assignments" className="font-semibold text-blue-800 hover:underline">Affectations des enseignants</Link>.</>}
        </p>
      </header>
      {(message || error) && (
        <p
          role={error || message.includes("échec") ? "alert" : "status"}
          className={`rounded-xl p-4 text-sm ${error ? "bg-red-50 text-red-800" : "bg-blue-50 text-blue-900"}`}
        >
          {error ? errorText(error) : message}
        </p>
      )}
      {loading ? (
        <p className="rounded-xl bg-white p-4 text-sm text-slate-600">
          Chargement des classes…
        </p>
      ) : classesQuery.data?.length ? (
        <>
          <label className="block max-w-xl text-sm font-medium text-slate-700">
            Classe de l’année scolaire active
            <select
              value={effectiveClassId}
              onChange={(event) => {
                setClassId(event.target.value);
                setTimetableId("");
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
            >
              {classesQuery.data.map((item) => (
                <option key={String(item.id)} value={String(item.id)}>
                  {String(item.name)}
                  {item.school_level && typeof item.school_level === "object"
                    ? ` · ${String((item.school_level as Row).name ?? "")}`
                    : ""}
                </option>
              ))}
            </select>
          </label>
          {canManage && (
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Créneaux de cours
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Les créneaux ne peuvent utiliser que les matières affectées à
                  la classe.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={timetable?.id ?? ""}
                  onChange={(event) => setTimetableId(event.target.value)}
                  className="min-w-56 rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="">Choisir un emploi du temps…</option>
                  {(timetablesQuery.data ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ·{" "}
                      {item.status === "published"
                        ? "Publié"
                        : item.status === "archived"
                          ? "Archivé"
                          : "Brouillon"}
                    </option>
                  ))}
                </select>
                <button
                  disabled={busy}
                  onClick={() =>
                    void submit(async () => {
                      const created = await schoolApi.post<Timetable>(
                        tenant!.id,
                        `classes/${encodeURIComponent(effectiveClassId)}/timetables`,
                        {
                          name: `Emploi du temps ${String(selectedClass?.name ?? "classe")}`,
                        },
                      );
                      setTimetableId(created.id);
                    }, "Emploi du temps brouillon créé.")
                  }
                  className="rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-800 disabled:opacity-50"
                >
                  Créer un brouillon
                </button>
              </div>
              {timetable && (
                <>
                  <p className="text-sm font-medium text-slate-700">
                    {timetable.name} ·{" "}
                    {timetable.status === "published"
                      ? "Publié"
                      : timetable.status === "archived"
                        ? "Archivé"
                        : "Brouillon"}
                  </p>
                  {rows(timetable.slots).length > 0 && (
                    <div className="divide-y divide-slate-100">
                      {[...rows(timetable.slots)]
                        .sort(
                          (a, b) =>
                            Number(a.day_of_week) - Number(b.day_of_week) ||
                            String(a.starts_at).localeCompare(
                              String(b.starts_at),
                            ),
                        )
                        .map((slot) => (
                          <div
                            key={String(slot.id)}
                            className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm"
                          >
                            <span className="w-24 font-medium">
                              {weekdays[Number(slot.day_of_week)]}
                            </span>
                            <span>
                              {String(slot.starts_at).slice(0, 5)}–
                              {String(slot.ends_at).slice(0, 5)}
                            </span>
                            <span>
                              {String(
                                (slot.subject as Row | undefined)?.name ??
                                  "Matière",
                              )}
                            </span>
                            <span className="text-slate-500">
                              {String(slot.room ?? "Sans salle")}
                            </span>
                            {timetable.status === "draft" && (
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void submit(
                                    () =>
                                      schoolApi.delete(
                                        tenant!.id,
                                        `timetables/${encodeURIComponent(timetable.id)}/slots/${encodeURIComponent(String(slot.id))}`,
                                      ),
                                    "Créneau supprimé.",
                                  )
                                }
                                className="ml-auto text-red-700 hover:underline"
                              >
                                Supprimer
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  )}
                  {timetable.status === "draft" && (
                    <>
                      <form
                        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void submit(
                            () =>
                              schoolApi.post(
                                tenant!.id,
                                `timetables/${encodeURIComponent(timetable.id)}/slots`,
                                {
                                  day_of_week: Number(day),
                                  starts_at: startsAt,
                                  ends_at: endsAt,
                                  subject_id: subjectId,
                                  room: room || null,
                                },
                              ),
                            "Créneau ajouté.",
                          );
                        }}
                      >
                        <select
                          required
                          value={day}
                          onChange={(event) => setDay(event.target.value)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        >
                          {weekdays.slice(1, 7).map((name, index) => (
                            <option key={name} value={index + 1}>
                              {name}
                            </option>
                          ))}
                        </select>
                        <select
                          required
                          value={subjectId}
                          onChange={(event) => setSubjectId(event.target.value)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        >
                          <option value="">Matière…</option>
                          {(assignmentsQuery.data ?? []).map((item) => (
                            <option
                              key={String(
                                (item.subject as Row | undefined)?.id,
                              )}
                              value={String(
                                (item.subject as Row | undefined)?.id,
                              )}
                            >
                              {String(
                                (item.subject as Row | undefined)?.name ??
                                  "Matière",
                              )}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label="Heure de début"
                          type="time"
                          required
                          value={startsAt}
                          onChange={(event) => setStartsAt(event.target.value)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        />
                        <input
                          aria-label="Heure de fin"
                          type="time"
                          required
                          value={endsAt}
                          onChange={(event) => setEndsAt(event.target.value)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        />
                        <input
                          aria-label="Salle"
                          placeholder="Salle"
                          value={room}
                          onChange={(event) => setRoom(event.target.value)}
                          className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                        />
                        <button
                          disabled={busy || !subjectId}
                          className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          Ajouter
                        </button>
                      </form>
                      <p className="text-xs text-slate-500">
                        La publication est bloquée en cas de chevauchement dans
                        la classe ou dans le planning d’un professeur.
                      </p>
                      {canPublish && (
                        <button
                          disabled={busy || rows(timetable.slots).length === 0}
                          onClick={() =>
                            void submit(
                              () =>
                                schoolApi.post(
                                  tenant!.id,
                                  `timetables/${encodeURIComponent(timetable.id)}/publish`,
                                  {},
                                ),
                              "Emploi du temps publié. Il est maintenant visible dans les espaces autorisés.",
                            )
                          }
                          className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                          Publier l’emploi du temps
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </section>
          )}
          {!canManage && timetable?.status === "published" && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <header className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-semibold text-slate-900">
                  {timetable.name} · emploi du temps publié
                </h2>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      {["Jour", "Heure", "Matière", "Salle"].map((label) => (
                        <th key={label} className="px-4 py-3">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...rows(timetable.slots)]
                      .sort(
                        (a, b) =>
                          Number(a.day_of_week) - Number(b.day_of_week) ||
                          String(a.starts_at).localeCompare(
                            String(b.starts_at),
                          ),
                      )
                      .map((slot) => (
                        <tr key={String(slot.id)}>
                          <td className="px-4 py-3">
                            {weekdays[Number(slot.day_of_week)]}
                          </td>
                          <td className="px-4 py-3">
                            {String(slot.starts_at).slice(0, 5)}–
                            {String(slot.ends_at).slice(0, 5)}
                          </td>
                          <td className="px-4 py-3">
                            {String(
                              (slot.subject as Row | undefined)?.name ?? "—",
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {String(slot.room ?? "—")}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : (
        <p className="rounded-xl bg-white p-5 text-sm text-slate-600">
          {error
            ? errorText(error)
            : "Aucune classe n’est disponible pour l’année scolaire active."}
        </p>
      )}
    </main>
  );
}
