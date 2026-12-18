"use client";

import { useMemo, useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";

type Row = Record<string, unknown>;
type SlotDraft = {
  id: string;
  subject_id: string;
  day_of_week: string;
  starts_at: string;
  ends_at: string;
  room: string;
};
type AvailabilityDraft = {
  id: string;
  day_of_week: string;
  starts_at: string;
  ends_at: string;
  note: string;
};

function rows(value: unknown): Row[] {
  if (Array.isArray(value)) {
    return value.filter(
      (row): row is Row => Boolean(row) && typeof row === "object",
    );
  }
  if (value && typeof value === "object") {
    return rows((value as Row).data);
  }
  return [];
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : "";
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function isPrimary(schoolClass: Row): boolean {
  const level = schoolClass.level as Row | undefined;
  const cycle = text(level?.cycle).toLocaleLowerCase("fr-FR");
  const name = text(level?.name).toLocaleUpperCase("fr-FR");
  return (
    cycle.includes("prim") ||
    ["CI", "CP", "CE1", "CE2", "CM1", "CM2"].includes(name)
  );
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
const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500";

export function TeacherOnboardingWizard({
  schoolId,
  classes,
}: {
  schoolId: string | number;
  classes: Row[];
}) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [teacher, setTeacher] = useState<Row | null>(null);
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [specialties, setSpecialties] = useState("");
  const [hiredOn, setHiredOn] = useState("");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<
    Record<string, string[]>
  >({});
  const [availabilities, setAvailabilities] = useState<AvailabilityDraft[]>([]);
  const [slotsByClass, setSlotsByClass] = useState<Record<string, SlotDraft[]>>(
    {},
  );
  const [timetableIds, setTimetableIds] = useState<Record<string, string>>({});
  const [savedSlots, setSavedSlots] = useState<string[]>([]);

  const selectedClasses = useMemo(
    () => classes.filter((item) => selectedClassIds.includes(text(item.id))),
    [classes, selectedClassIds],
  );
  const subjectQueries = useQueries({
    queries: selectedClasses.map((schoolClass) => {
      const level = schoolClass.level as Row | undefined;
      const levelId = text(level?.id ?? schoolClass.school_level_id);
      const seriesId = text(schoolClass.school_series_id);
      return {
        queryKey: ["teacher-onboarding-subjects", schoolId, levelId, seriesId],
        enabled: Boolean(levelId),
        queryFn: async () =>
          rows(
            await schoolApi.get<unknown>(schoolId, "subjects", {
              school_level_id: levelId,
              ...(seriesId ? { school_series_id: seriesId } : {}),
            }),
          ),
      };
    }),
  });

  function subjectsForClass(schoolClass: Row): Row[] {
    const selectedIndex = selectedClasses.findIndex(
      (item) => text(item.id) === text(schoolClass.id),
    );
    return subjectQueries[selectedIndex]?.data ?? [];
  }

  function selectedSubjectsForClass(schoolClass: Row): string[] {
    const classId = text(schoolClass.id);
    return (
      selectedSubjectIds[classId] ??
      (isPrimary(schoolClass)
        ? subjectsForClass(schoolClass).map((item) => text(item.id))
        : [])
    );
  }

  function toggleClass(classId: string, checked: boolean): void {
    setSelectedClassIds((current) =>
      checked ? [...current, classId] : current.filter((id) => id !== classId),
    );
  }

  function changeSubjects(
    classId: string,
    subjectId: string,
    checked: boolean,
    schoolClass: Row,
  ): void {
    const current = selectedSubjectsForClass(schoolClass);
    const limit = schoolClass.teacher_subject_limit;
    if (checked && limit !== null && limit !== undefined && current.length >= Number(limit)) {
      setMessage(`Cette classe limite chaque enseignant à ${text(limit)} matière(s).`);
      return;
    }
    setMessage("");
    setSelectedSubjectIds((previous) => ({
      ...previous,
      [classId]: checked
        ? [...new Set([...current, subjectId])]
        : current.filter((id) => id !== subjectId),
    }));
  }

  async function createTeacherAndAssignments(): Promise<void> {
    const assignments = selectedClasses.map((schoolClass) => ({
      school_class_id: text(schoolClass.id),
      subject_ids: selectedSubjectsForClass(schoolClass),
    }));
    if (assignments.some((item) => item.subject_ids.length === 0)) {
      setMessage(
        "Choisissez au moins une matière pour chaque classe sélectionnée.",
      );
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await schoolApi.post<Row>(schoolId, "teachers", {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
        qualifications: qualifications
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        specialties: specialties
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        hired_on: hiredOn || null,
        professional_status: "active",
        assignments,
        availabilities: availabilities.map(
          ({ day_of_week, starts_at, ends_at, note }) => ({
            day_of_week: Number(day_of_week),
            starts_at,
            ends_at,
            note: note || null,
            is_available: true,
          }),
        ),
      });
      const createdTeacher = response.teacher as Row | undefined;
      setTeacher(createdTeacher ?? response);
      const temporaryCredentials = response.temporary_credentials as
        | Row
        | undefined;
      if (
        typeof temporaryCredentials?.email === "string" &&
        typeof temporaryCredentials.password === "string"
      ) {
        setCredentials({
          email: temporaryCredentials.email,
          password: temporaryCredentials.password,
        });
      }
      await queryClient.invalidateQueries({
        queryKey: ["workspace", schoolId, "teachers"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["class-subject-assignments"],
      });
      setStep(3);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de créer le profil enseignant.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveTimetables(): Promise<void> {
    setBusy(true);
    setMessage("");
    try {
      for (const schoolClass of selectedClasses) {
        const classId = text(schoolClass.id);
        const slots = (slotsByClass[classId] ?? []).filter(
          (slot) => slot.subject_id && slot.starts_at && slot.ends_at,
        );
        if (!slots.length) continue;
        let timetableId = timetableIds[classId];
        if (!timetableId) {
          const timetableName = `Emploi du temps ${text(schoolClass.name)} · ${firstName} ${lastName}`;
          const existingTimetables = rows(await schoolApi.get<unknown>(schoolId, `classes/${encodeURIComponent(classId)}/timetables`));
          const existingDraft = existingTimetables.find((item) => item.status === "draft" && text(item.name) === timetableName);
          if (existingDraft) {
            timetableId = text(existingDraft.id);
          } else {
            const timetable = await schoolApi.post<Row>(schoolId, `classes/${encodeURIComponent(classId)}/timetables`, { name: timetableName });
            timetableId = text(timetable.id);
          }
          setTimetableIds((current) => ({
            ...current,
            [classId]: timetableId,
          }));
        }
        const timetableSlots = rows(await schoolApi.get<unknown>(schoolId, `timetables/${encodeURIComponent(timetableId)}/slots`));
        for (const slot of slots) {
          const slotKey = `${classId}:${slot.id}`;
          if (savedSlots.includes(slotKey)) continue;
          const alreadySaved = timetableSlots.some((savedSlot) =>
            text(savedSlot.subject_id) === slot.subject_id
            && Number(savedSlot.day_of_week) === Number(slot.day_of_week)
            && text(savedSlot.starts_at).slice(0, 5) === slot.starts_at
            && text(savedSlot.ends_at).slice(0, 5) === slot.ends_at
            && text(savedSlot.room) === slot.room,
          );
          if (alreadySaved) {
            setSavedSlots((current) => [...current, slotKey]);
            continue;
          }
          await schoolApi.post(
            schoolId,
            `timetables/${encodeURIComponent(timetableId)}/slots`,
            {
              subject_id: slot.subject_id,
              day_of_week: Number(slot.day_of_week),
              starts_at: slot.starts_at,
              ends_at: slot.ends_at,
              room: slot.room || null,
            },
          );
          setSavedSlots((current) => [...current, slotKey]);
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["class-timetables"] });
      setStep(4);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Le profil est créé, mais un planning n’a pas pu être enregistré. Corrigez le conflit puis réessayez.",
      );
    } finally {
      setBusy(false);
    }
  }

  function updateSlot(
    classId: string,
    slotId: string,
    changes: Partial<SlotDraft>,
  ): void {
    setSlotsByClass((current) => ({
      ...current,
      [classId]: (current[classId] ?? []).map((slot) =>
        slot.id === slotId ? { ...slot, ...changes } : slot,
      ),
    }));
  }

  function updateAvailability(
    id: string,
    changes: Partial<AvailabilityDraft>,
  ): void {
    setAvailabilities((current) =>
      current.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }

  const steps = [
    "Profil",
    "Classes et matières",
    "Disponibilités et planning",
    "Terminé",
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
      <header className="border-t-4 border-[var(--mustard)] bg-[var(--forest)] px-5 py-6 text-white sm:px-7">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-200">
          Assistant de création
        </p>
        <h2 className="mt-2 text-2xl font-semibold">Créer un enseignant</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-blue-100">
          Créez son compte, sélectionnez ses classes et matières, puis préparez
          ses disponibilités et ses emplois du temps.
        </p>
        <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((label, index) => {
            const number = index + 1;
            return (
              <li
                key={label}
                className={`rounded-xl px-3 py-2 text-xs font-semibold ${step === number ? "bg-white text-blue-950" : step > number ? "bg-blue-700 text-white" : "bg-blue-900/50 text-blue-200"}`}
              >
                <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/10">
                  {number}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      </header>

      {message && (
        <p
          role="alert"
          className="mx-5 mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 sm:mx-7"
        >
          {message}
        </p>
      )}

      {step === 1 && (
        <div className="space-y-5 p-5 sm:p-7">
          <div>
            <h3 className="font-semibold text-slate-900">
              Informations professionnelles
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Un compte de connexion sera créé automatiquement. L’adresse e-mail
              peut être ajoutée maintenant ou générée par la plateforme.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Prénom *
              <input
                required
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Nom *
              <input
                required
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              E-mail (facultatif)
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClass}
                placeholder="enseignant@ecole.bj"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Téléphone
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Adresse
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Qualifications
              <input
                value={qualifications}
                onChange={(event) => setQualifications(event.target.value)}
                className={inputClass}
                placeholder="Licence, CAPES… (séparés par des virgules)"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Spécialités
              <input
                value={specialties}
                onChange={(event) => setSpecialties(event.target.value)}
                className={inputClass}
                placeholder="Mathématiques, Physique…"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Date d’embauche
              <input
                type="date"
                value={hiredOn}
                onChange={(event) => setHiredOn(event.target.value)}
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={!firstName.trim() || !lastName.trim()}
              onClick={() => {
                setMessage("");
                setStep(2);
              }}
              className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Continuer vers les classes
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 p-5 sm:p-7">
          <div>
            <h3 className="font-semibold text-slate-900">
              Choisir les classes et les matières
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Vous pouvez sélectionner des classes de plusieurs cycles. Au
              primaire, toutes les matières sont proposées par défaut.
            </p>
          </div>
          {!classes.length ? (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              Aucune classe n’est disponible pour l’année scolaire active. Créez
              d’abord les classes concernées.
            </p>
          ) : (
            <div className="space-y-3">
              {classes.map((schoolClass) => {
                const classId = text(schoolClass.id);
                const selected = selectedClassIds.includes(classId);
                const subjectIndex = selectedClasses.findIndex(
                  (item) => text(item.id) === classId,
                );
                const query = subjectQueries[subjectIndex];
                const availableSubjects = query?.data ?? [];
                return (
                  <article
                    key={classId}
                    className={`rounded-xl border p-4 ${selected ? "border-blue-300 bg-blue-50/40" : "border-slate-200"}`}
                  >
                    <label className="flex cursor-pointer items-center gap-3 font-semibold text-slate-900">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(event) =>
                          toggleClass(classId, event.target.checked)
                        }
                      />
                      <span>{text(schoolClass.name)}</span>
                      <span className="text-xs font-normal text-slate-500">
                        {text((schoolClass.level as Row | undefined)?.cycle)} ·{" "}
                        {text((schoolClass.level as Row | undefined)?.name)}
                        {text((schoolClass.series as Row | undefined)?.name)
                          ? ` · Série ${text((schoolClass.series as Row).name)}`
                          : ""}
                      </span>
                    </label>
                    {selected && (
                      <div className="mt-4 border-t border-slate-200 pt-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {isPrimary(schoolClass)
                            ? "Toutes les matières sont cochées · ajustez si besoin"
                            : "Matières confiées à cet enseignant"}
                        </p>
                        {query?.isPending ? (
                          <p className="text-sm text-slate-500">
                            Chargement des matières…
                          </p>
                        ) : query?.isError ? (
                          <p role="alert" className="text-sm text-red-700">
                            {query.error.message}
                          </p>
                        ) : availableSubjects.length ? (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {availableSubjects.map((subject) => (
                              <label
                                key={text(subject.id)}
                                className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedSubjectsForClass(
                                    schoolClass,
                                  ).includes(text(subject.id))}
                                  onChange={(event) =>
                                    changeSubjects(
                                      classId,
                                      text(subject.id),
                                      event.target.checked,
                                      schoolClass,
                                    )
                                  }
                                />
                                <span>{text(subject.name)}</span>
                                {text(subject.code) && (
                                  <span className="ml-auto text-xs text-slate-400">
                                    {text(subject.code)}
                                  </span>
                                )}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-amber-800">
                            Aucune matière n’est configurée pour cette classe.
                            Configurez d’abord le catalogue par niveau et série.
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
          <div className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-semibold text-slate-900">
                  Disponibilités hebdomadaires
                </h4>
                <p className="text-xs text-slate-500">
                  Facultatif · elles seront enregistrées sur le profil
                  enseignant.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setAvailabilities((current) => [
                    ...current,
                    {
                      id: newId(),
                      day_of_week: "1",
                      starts_at: "08:00",
                      ends_at: "12:00",
                      note: "",
                    },
                  ])
                }
                className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-800"
              >
                Ajouter une disponibilité
              </button>
            </div>
            {availabilities.map((availability) => (
              <div
                key={availability.id}
                className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_1.5fr_auto]"
              >
                <select
                  value={availability.day_of_week}
                  onChange={(event) =>
                    updateAvailability(availability.id, {
                      day_of_week: event.target.value,
                    })
                  }
                  className={inputClass}
                >
                  {weekdays.slice(1).map((day, index) => (
                    <option key={day} value={String(index + 1)}>
                      {day}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={availability.starts_at}
                  onChange={(event) =>
                    updateAvailability(availability.id, {
                      starts_at: event.target.value,
                    })
                  }
                  className={inputClass}
                />
                <input
                  type="time"
                  value={availability.ends_at}
                  onChange={(event) =>
                    updateAvailability(availability.id, {
                      ends_at: event.target.value,
                    })
                  }
                  className={inputClass}
                />
                <input
                  value={availability.note}
                  onChange={(event) =>
                    updateAvailability(availability.id, {
                      note: event.target.value,
                    })
                  }
                  className={inputClass}
                  placeholder="Note (facultative)"
                />
                <button
                  type="button"
                  onClick={() =>
                    setAvailabilities((current) =>
                      current.filter((item) => item.id !== availability.id),
                    )
                  }
                  className="px-2 text-sm text-red-700"
                >
                  Retirer
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              Retour
            </button>
            <button
              type="button"
              disabled={
                busy ||
                !selectedClasses.length ||
                subjectQueries.some((query) => query.isPending)
              }
              onClick={() => void createTeacherAndAssignments()}
              className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy
                ? "Création du compte et des affectations…"
                : "Créer l’enseignant et continuer"}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5 p-5 sm:p-7">
          {credentials && (
            <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <h3 className="font-semibold">
                Identifiants provisoires · à transmettre de façon sécurisée
              </h3>
              <p className="mt-2">
                Connexion : <strong>{credentials.email}</strong>
              </p>
              <p>
                Mot de passe :{" "}
                <strong className="select-all">{credentials.password}</strong>
              </p>
              <p className="mt-2 text-xs">
                L’enseignant devra changer ce mot de passe à la première
                connexion.
              </p>
            </aside>
          )}
          <div>
            <h3 className="font-semibold text-slate-900">
              Préparer les emplois du temps
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Ajoutez les créneaux par classe. Ils seront enregistrés comme
              brouillons; les disponibilités et les conflits entre classes sont
              vérifiés lors de la publication.
            </p>
          </div>
          {selectedClasses.map((schoolClass) => {
            const classId = text(schoolClass.id);
            const selectedIds = selectedSubjectsForClass(schoolClass);
            const classSubjects = subjectsForClass(schoolClass).filter(
              (subject) => selectedIds.includes(text(subject.id)),
            );
            const classSlots = slotsByClass[classId] ?? [];
            return (
              <section
                key={classId}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <h4 className="font-semibold text-slate-900">
                    {text(schoolClass.name)}
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setSlotsByClass((current) => ({
                        ...current,
                        [classId]: [
                          ...(current[classId] ?? []),
                          {
                            id: newId(),
                            subject_id: text(classSubjects[0]?.id),
                            day_of_week: "1",
                            starts_at: "08:00",
                            ends_at: "09:00",
                            room: "",
                          },
                        ],
                      }))
                    }
                    className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-800"
                  >
                    Ajouter un cours
                  </button>
                </div>
                {!classSlots.length && (
                  <p className="mt-2 text-sm text-slate-500">
                    Aucun créneau ajouté · vous pourrez préparer l’emploi du
                    temps plus tard.
                  </p>
                )}
                <div className="mt-3 space-y-2">
                  {classSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="grid gap-2 sm:grid-cols-[1.2fr_1fr_1fr_1fr_1.2fr_auto]"
                    >
                      <select
                        value={slot.subject_id}
                        onChange={(event) =>
                          updateSlot(classId, slot.id, {
                            subject_id: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        <option value="">Matière</option>
                        {classSubjects.map((subject) => (
                          <option
                            key={text(subject.id)}
                            value={text(subject.id)}
                          >
                            {text(subject.name)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={slot.day_of_week}
                        onChange={(event) =>
                          updateSlot(classId, slot.id, {
                            day_of_week: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        {weekdays.slice(1, 6).map((day, index) => (
                          <option key={day} value={String(index + 1)}>
                            {day}
                          </option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={slot.starts_at}
                        onChange={(event) =>
                          updateSlot(classId, slot.id, {
                            starts_at: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                      <input
                        type="time"
                        value={slot.ends_at}
                        onChange={(event) =>
                          updateSlot(classId, slot.id, {
                            ends_at: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                      <input
                        value={slot.room}
                        onChange={(event) =>
                          updateSlot(classId, slot.id, {
                            room: event.target.value,
                          })
                        }
                        className={inputClass}
                        placeholder="Salle"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSlotsByClass((current) => ({
                            ...current,
                            [classId]: classSlots.filter(
                              (item) => item.id !== slot.id,
                            ),
                          }))
                        }
                        className="px-2 text-sm text-red-700"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          <div className="flex flex-wrap justify-between gap-2">
            <span className="text-xs text-slate-500">
              Le profil et les affectations sont déjà enregistrés.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
              >
                Terminer sans planning
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveTimetables()}
                className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy
                  ? "Enregistrement des brouillons…"
                  : "Enregistrer les plannings"}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4 p-5 sm:p-7">
          <div className="rounded-xl bg-emerald-50 p-5">
            <h3 className="font-semibold text-emerald-950">
              Le profil enseignant est prêt
            </h3>
            <p className="mt-1 text-sm text-emerald-900">
              {text((teacher?.user as Row | undefined)?.name) ||
                `${firstName} ${lastName}`}{" "}
              · {selectedClasses.length} classe(s) ·{" "}
              {selectedClasses.reduce(
                (count, schoolClass) =>
                  count + selectedSubjectsForClass(schoolClass).length,
                0,
              )}{" "}
              affectation(s).
            </p>
            <p className="mt-2 text-sm text-emerald-900">
              Les emplois du temps enregistrés sont des brouillons. Vérifiez-les
              puis publiez-les depuis le menu Emplois du temps.
            </p>
          </div>
          {credentials && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <strong>Identifiants à transmettre :</strong> {credentials.email}{" "}
              · <span className="select-all">{credentials.password}</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
          >
            Créer un autre enseignant
          </button>
        </div>
      )}
    </section>
  );
}
