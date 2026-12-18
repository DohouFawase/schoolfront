"use client";

import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, School } from "lucide-react";

type Row = Record<string, unknown>;
type Guardian = {
  relationship_type: string;
  relationship_details: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  address: string;
  profession: string;
  is_primary_contact: boolean;
};
type SubmissionResult = {
  student: { first_name: string; last_name: string };
  school_identifier: string;
  enrollment: { number: string };
  class: string;
  academic_year: string | null;
  student_portal_ready: boolean;
  student_temporary_password: string | null;
  guardians: Array<{
    name: string;
    email: string | null;
    portal_ready: boolean;
    temporary_password: string | null;
    relationship: string;
  }>;
  pending_review: boolean;
};
type EnrollmentOptions = {
  school: { name: string; slug: string };
  academic_year: { id: string; name: string };
  levels: Row[];
  classes: Row[];
};

const steps = ["Élève", "Affectation", "Responsables", "Récapitulatif"];
const inputClass =
  "mt-1 w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-white px-3.5 py-3 text-sm text-[var(--text)] outline-none transition focus:border-[var(--terracotta)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--terracotta)_18%,transparent)]";
const labelClass = "block text-sm font-medium text-slate-700";
const emptyGuardian = (): Guardian => ({
  relationship_type: "father",
  relationship_details: "",
  first_name: "",
  last_name: "",
  phone: "",
  email: "",
  address: "",
  profession: "",
  is_primary_contact: true,
});

function value(row: Row, key: string): string {
  const item = row[key];
  return typeof item === "string" || typeof item === "number"
    ? String(item)
    : "";
}

function schoolLevelId(schoolClass: Row): string {
  const direct = value(schoolClass, "school_level_id");
  if (direct) return direct;
  const level = schoolClass.level;
  return level && typeof level === "object" ? value(level as Row, "id") : "";
}

async function publicEnrollmentRequest<T>(
  schoolSlug: string,
  method: "GET" | "POST",
  body?: FormData,
): Promise<T> {
  const response = await fetch(
    `/api/public-enrollment/${encodeURIComponent(schoolSlug)}`,
    {
      method,
      ...(body ? { body } : {}),
      headers: { Accept: "application/json" },
      cache: "no-store",
    },
  );
  const payload = (await response.json().catch(() => null)) as {
    message?: string;
    errors?: Record<string, string[]>;
  } | null;
  if (!response.ok) {
    const firstValidationMessage = payload?.errors
      ? Object.values(payload.errors).flat()[0]
      : undefined;
    throw new Error(
      firstValidationMessage ??
        payload?.message ??
        "La requête n’a pas abouti.",
    );
  }
  return payload as T;
}

export function StudentEnrollmentWizard({
  schoolSlug,
}: {
  schoolSlug: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [student, setStudent] = useState({
    first_name: "",
    last_name: "",
    gender: "",
    date_of_birth: "",
    birth_place: "",
    nationality: "Béninoise",
    address: "",
    npi: "",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [levelId, setLevelId] = useState("");
  const [classId, setClassId] = useState("");
  const [guardians, setGuardians] = useState<Guardian[]>([emptyGuardian()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SubmissionResult | null>(null);

  const optionsQuery = useQuery({
    queryKey: ["public-enrollment-options", schoolSlug],
    enabled: Boolean(schoolSlug),
    queryFn: () =>
      publicEnrollmentRequest<EnrollmentOptions>(schoolSlug, "GET"),
  });
  const school = optionsQuery.data?.school;
  const activeYear = optionsQuery.data?.academic_year;
  const yearId = activeYear?.id ?? "";
  const levels = (optionsQuery.data?.levels ?? [])
    .filter((level) => level.is_active !== false)
    .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
  const selectedLevel = levels.find((level) => value(level, "id") === levelId);
  const classes = useMemo(
    () =>
      (optionsQuery.data?.classes ?? []).filter(
        (schoolClass) =>
          schoolClass.status === "active" &&
          schoolLevelId(schoolClass) === levelId,
      ),
    [optionsQuery.data?.classes, levelId],
  );

  function updateStudent(key: keyof typeof student, next: string) {
    setStudent((current) => ({ ...current, [key]: next }));
  }

  function updateGuardian(
    index: number,
    key: keyof Guardian,
    next: string | boolean,
  ) {
    setGuardians((current) =>
      current.map((guardian, currentIndex) =>
        currentIndex === index
          ? { ...guardian, [key]: next }
          : key === "is_primary_contact" && next
            ? { ...guardian, is_primary_contact: false }
            : guardian,
      ),
    );
  }

  function nextStep(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    const section = formRef.current?.querySelector<HTMLElement>(
      `[data-step="${step}"]`,
    );
    if (!section) return;
    const invalid = section.querySelector<HTMLElement>(":invalid");
    if (invalid) {
      if (
        invalid instanceof HTMLInputElement ||
        invalid instanceof HTMLSelectElement ||
        invalid instanceof HTMLTextAreaElement
      )
        invalid.reportValidity();
      return;
    }
    if (step === 1 && !classId) {
      setError("Choisissez une classe pour continuer.");
      return;
    }
    setError("");
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolSlug || !yearId || !classId || !levelId) return;
    if (
      guardians.length === 0 ||
      guardians.some(
        (guardian) =>
          !guardian.first_name.trim() ||
          !guardian.last_name.trim() ||
          !guardian.phone.trim(),
      )
    ) {
      setError(
        "Renseignez au moins un responsable, avec son nom et son téléphone.",
      );
      setStep(2);
      return;
    }
    const guardianEmails = guardians
      .map((guardian) => guardian.email.trim().toLowerCase())
      .filter(Boolean);
    if (new Set(guardianEmails).size !== guardianEmails.length) {
      setError("Chaque responsable doit avoir une adresse e-mail différente.");
      setStep(2);
      return;
    }

    setBusy(true);
    setError("");
    const payload = new FormData();
    Object.entries(student).forEach(([key, item]) =>
      payload.append(`student[${key}]`, item),
    );
    if (photo) payload.append("student[photo]", photo);
    payload.append("school_level_id", levelId);
    payload.append("school_class_id", classId);
    guardians.forEach((guardian, index) =>
      Object.entries(guardian).forEach(([key, item]) => {
        payload.append(
          `guardians[${index}][${key}]`,
          typeof item === "boolean" ? (item ? "1" : "0") : item,
        );
      }),
    );

    try {
      const response = await publicEnrollmentRequest<SubmissionResult>(
        schoolSlug,
        "POST",
        payload,
      );
      setResult(response);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "L’inscription n’a pas pu être enregistrée.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!schoolSlug)
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-5">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-widest text-[var(--terracotta)]">
            OMO ILÉ ÌWÉ
          </p>
          <h1 className="mt-3 text-2xl font-semibold text-slate-900">
            Inscription publique
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Ouvrez le lien d’inscription communiqué par votre établissement pour
            accéder au formulaire.
          </p>
        </section>
      </main>
    );

  if (result)
    return (
      <main className="min-h-dvh bg-[var(--background)] px-5 py-10">
        <section className="mx-auto max-w-3xl rounded-[var(--radius-xl)] border border-[var(--border)] bg-white p-7 shadow-[var(--shadow-card)] sm:p-10">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-[var(--success-bg)] text-2xl text-[var(--success)]">
          <Check aria-hidden="true" className="size-6" />
          </div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-[var(--warning-ink)]">
            Dossier transmis
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">
            {result.student.first_name} {result.student.last_name}
          </h1>
          <p className="mt-3 rounded-2xl bg-[var(--warning-bg)] p-4 text-sm leading-6 text-[var(--charcoal)]">
            Le dossier de {result.student.first_name} a été transmis à {school?.name ?? "l’établissement"}.
            Il restera en attente pendant la vérification des pièces demandées. Aucun frais d’inscription n’est exigé pour l’année scolaire en cours.
            L’inscription sera confirmée par l’établissement après cette vérification.
          </p>
          <dl className="mt-6 grid gap-4 rounded-2xl bg-[var(--background-secondary)] p-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Matricule</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {result.enrollment.number}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Référence élève</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {result.school_identifier}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Classe demandée</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {result.class}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Année scolaire</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                {result.academic_year ?? "Année active"}
              </dd>
            </div>
          </dl>
          <p className="mt-6 rounded-xl bg-[var(--information-bg)] p-4 text-sm leading-6 text-[var(--charcoal)]">
            Les accès aux portails élève et parent seront préparés après la validation du dossier par l’établissement.
          </p>
          <button
            type="button"
            onClick={() =>
              router.push(`/?ecole=${encodeURIComponent(schoolSlug)}`)
            }
            className="mt-7 min-h-11 rounded-xl bg-[var(--terracotta)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--terracotta-hover)]"
          >
            Déposer un autre dossier
          </button>
        </section>
      </main>
    );

  const loading = optionsQuery.isPending;
  const loadError = optionsQuery.error;
  const stepsProgress = `${Math.round(((step + 1) / steps.length) * 100)}%`;
  const guardianRelationshipOptions = [
    ["father", "Père"],
    ["mother", "Mère"],
    ["guardian", "Tuteur / tutrice"],
    ["grandfather", "Grand-père"],
    ["grandmother", "Grand-mère"],
    ["other", "Autre"],
  ];

  return (
    <main className="min-h-dvh bg-[var(--background)] px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="relative overflow-hidden rounded-[var(--radius-xl)] border-t-4 border-[var(--mustard)] bg-[var(--forest)] p-7 text-white sm:p-10">
          <div className="relative flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--terracotta)] text-white shadow-sm">
              <School aria-hidden="true" className="size-6" strokeWidth={1.7} />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-[var(--mustard)]">OMO ILÉ ÌWÉ</p>
              <p className="mt-0.5 text-xs text-white/75">Portail d’inscription scolaire</p>
            </div>
          </div>
          <p className="relative mt-6 text-sm font-medium text-white/80">
            {school?.name ?? "OMO ILÉ ÌWÉ"}
          </p>
          <h1 className="relative mt-2 text-[30px] font-semibold tracking-tight sm:text-4xl">
            Inscrire un élève
          </h1>
          <p className="relative mt-3 max-w-2xl text-sm leading-6 text-white/80">
            Un seul formulaire pour le dossier de l’élève, son affectation
            scolaire et ses responsables.
          </p>
          <div className="relative mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-sm text-white">
            <span className="size-2 rounded-full bg-[var(--mustard)]" aria-hidden="true" />
            Année active :
            {activeYear?.name ||
              (optionsQuery.isPending ? "chargement…" : "non configurée")}
          </div>
        </header>

        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <ol
            className="grid grid-cols-4 gap-2"
            aria-label="Étapes du formulaire"
          >
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={index === step ? "step" : undefined}
                className="min-w-0"
              >
                <div
                  className={`mb-2 h-1.5 rounded-full ${index <= step ? "bg-[var(--terracotta)]" : "bg-[var(--background-secondary)]"}`}
                />
                <p
                  className={`truncate text-xs font-semibold sm:text-sm ${index === step ? "text-[var(--forest)]" : "text-[var(--text-secondary)]"}`}
                >
                  <span className="mr-1.5">0{index + 1}</span>
                  {label}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-3 h-1 rounded-full bg-[var(--background-secondary)]">
            <div
              className="h-1 rounded-full bg-[var(--terracotta)] transition-all"
              style={{ width: stepsProgress }}
            />
          </div>
        </section>

        {loadError && (
          <p
            role="alert"
            className="rounded-2xl bg-red-50 p-4 text-sm text-red-800"
          >
            {loadError instanceof Error
              ? loadError.message
              : "Impossible de charger la configuration scolaire."}
          </p>
        )}
        {loading && (
          <p className="rounded-2xl bg-white p-5 text-sm text-slate-500">
            Chargement des années, niveaux et classes…
          </p>
        )}
        {!loading && !loadError && !yearId && (
          <p
            role="alert"
            className="rounded-2xl bg-[var(--warning-bg)] p-5 text-sm text-[var(--charcoal)]"
          >
            Aucune année scolaire active. Activez une année et configurez les
            classes avant de commencer.
          </p>
        )}
        {!loading && !loadError && yearId && levels.length === 0 && (
          <p
            role="alert"
            className="rounded-2xl bg-[var(--warning-bg)] p-5 text-sm text-[var(--charcoal)]"
          >
            Aucun niveau actif n’est configuré pour cet établissement.
          </p>
        )}

        {!loading && !loadError && yearId && levels.length > 0 && (
          <form
            ref={formRef}
            noValidate
            onSubmit={(event) => void submit(event)}
            className="space-y-6"
          >
            <section
              data-step="0"
              hidden={step !== 0}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--terracotta)]">
                  Étape 1 sur 4
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  Informations personnelles de l’élève
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Les champs marqués d’un astérisque sont obligatoires.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className={labelClass}>
                  Nom *
                  <input
                    required
                    maxLength={100}
                    autoComplete="family-name"
                    value={student.last_name}
                    onChange={(event) =>
                      updateStudent("last_name", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Prénoms *
                  <input
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    value={student.first_name}
                    onChange={(event) =>
                      updateStudent("first_name", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Sexe *
                  <select
                    required
                    value={student.gender}
                    onChange={(event) =>
                      updateStudent("gender", event.target.value)
                    }
                    className={inputClass}
                  >
                    <option value="">Sélectionner</option>
                    <option value="female">Féminin</option>
                    <option value="male">Masculin</option>
                    <option value="other">Autre</option>
                    <option value="undisclosed">Non renseigné</option>
                  </select>
                </label>
                <label className={labelClass}>
                  Date de naissance *
                  <input
                    required
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                    value={student.date_of_birth}
                    onChange={(event) =>
                      updateStudent("date_of_birth", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Lieu de naissance *
                  <input
                    required
                    maxLength={150}
                    value={student.birth_place}
                    onChange={(event) =>
                      updateStudent("birth_place", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Nationalité *
                  <input
                    required
                    maxLength={100}
                    value={student.nationality}
                    onChange={(event) =>
                      updateStudent("nationality", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Numéro NPI
                  <input
                    maxLength={40}
                    value={student.npi}
                    onChange={(event) =>
                      updateStudent("npi", event.target.value)
                    }
                    className={inputClass}
                  />
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    S’il existe, il permet de retrouver le dossier de l’élève.
                  </span>
                </label>
                <label className={labelClass}>
                  Photo de l’élève
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) =>
                      setPhoto(event.target.files?.[0] ?? null)
                    }
                    className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--cream-secondary)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--forest)]`}
                  />
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Adresse de l’élève
                  <textarea
                    rows={2}
                    maxLength={255}
                    value={student.address}
                    onChange={(event) =>
                      updateStudent("address", event.target.value)
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            </section>

            <section
              data-step="1"
              hidden={step !== 1}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--terracotta)]">
                  Étape 2 sur 4
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  Affectation scolaire
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Les choix proviennent des niveaux et classes configurés pour
                  l’année active.
                </p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className={labelClass}>
                  Cycle *
                  <select
                    required
                    value={selectedLevel ? value(selectedLevel, "cycle") : ""}
                    onChange={(event) => {
                      const firstLevel = levels.find(
                        (level) => value(level, "cycle") === event.target.value,
                      );
                      setLevelId(value(firstLevel ?? {}, "id"));
                      setClassId("");
                      setError("");
                    }}
                    className={inputClass}
                  >
                    <option value="">Sélectionner un cycle</option>
                    {[...new Set(levels.map((level) => value(level, "cycle")))]
                      .filter(Boolean)
                      .map((cycle) => (
                        <option key={cycle} value={cycle}>
                          {cycle}
                        </option>
                      ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Classe / niveau *
                  <select
                    required
                    value={levelId}
                    onChange={(event) => {
                      setLevelId(event.target.value);
                      setClassId("");
                    }}
                    className={inputClass}
                  >
                    <option value="">Sélectionner un niveau</option>
                    {levels
                      .filter(
                        (level) =>
                          !selectedLevel ||
                          value(level, "cycle") ===
                            value(selectedLevel, "cycle"),
                      )
                      .map((level) => (
                        <option
                          key={value(level, "id")}
                          value={value(level, "id")}
                        >
                          {value(level, "name")}
                        </option>
                      ))}
                  </select>
                </label>
                <label className={`${labelClass} sm:col-span-2`}>
                  Classe / subdivision *
                  <select
                    required
                    value={classId}
                    onChange={(event) => {
                      setClassId(event.target.value);
                      setError("");
                    }}
                    disabled={!levelId || classes.length === 0}
                    className={inputClass}
                  >
                    <option value="">
                      {classes.length
                        ? "Sélectionner la classe"
                        : "Aucune classe configurée pour ce niveau"}
                    </option>
                    {classes.map((schoolClass) => (
                      <option
                        key={value(schoolClass, "id")}
                        value={value(schoolClass, "id")}
                      >
                        {value(schoolClass, "name")}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    La classe inclut sa subdivision configurée (par exemple CI
                    A, CI B ou 6e 1).
                  </span>
                </label>
              </div>
            </section>

            <section
              data-step="2"
              hidden={step !== 2}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-[var(--terracotta)]">
                    Étape 3 sur 4
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-slate-900">
                    Parents et responsables légaux
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Ajoutez une adresse e-mail pour préparer l’accès au portail
                    parent.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setGuardians((current) => [
                      ...current,
                      { ...emptyGuardian(), is_primary_contact: false },
                    ])
                  }
                  disabled={guardians.length >= 8}
                  className="min-h-11 rounded-xl border border-[var(--border-strong)] px-4 py-2.5 text-sm font-semibold text-[var(--forest)] transition hover:bg-[var(--background-secondary)] disabled:opacity-50"
                >
                  + Ajouter un responsable
                </button>
              </div>
              <div className="space-y-5">
                {guardians.map((guardian, index) => (
                  <article
                    key={index}
                    className="rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold text-slate-900">
                        Responsable {index + 1}
                      </h3>
                      {guardians.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setGuardians((current) =>
                              current
                                .filter(
                                  (_, currentIndex) => currentIndex !== index,
                                )
                                .map((item, currentIndex) => ({
                                  ...item,
                                  is_primary_contact:
                                    currentIndex === 0
                                      ? item.is_primary_contact ||
                                        !current.some(
                                          (old, oldIndex) =>
                                            oldIndex !== index &&
                                            old.is_primary_contact,
                                        )
                                      : item.is_primary_contact,
                                })),
                            )
                          }
                          className="text-sm font-medium text-red-700"
                        >
                          Supprimer
                        </button>
                      )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className={labelClass}>
                        Lien avec l’élève *
                        <select
                          required
                          value={guardian.relationship_type}
                          onChange={(event) =>
                            updateGuardian(
                              index,
                              "relationship_type",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                        >
                          {guardianRelationshipOptions.map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {guardian.relationship_type === "other" && (
                        <label className={labelClass}>
                          Précisez le lien *
                          <input
                            required
                            maxLength={255}
                            value={guardian.relationship_details}
                            onChange={(event) =>
                              updateGuardian(
                                index,
                                "relationship_details",
                                event.target.value,
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                      )}
                      <label className={labelClass}>
                        Nom *
                        <input
                          required
                          maxLength={100}
                          value={guardian.last_name}
                          onChange={(event) =>
                            updateGuardian(
                              index,
                              "last_name",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className={labelClass}>
                        Prénoms *
                        <input
                          required
                          maxLength={100}
                          value={guardian.first_name}
                          onChange={(event) =>
                            updateGuardian(
                              index,
                              "first_name",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className={labelClass}>
                        Téléphone *
                        <input
                          required
                          type="tel"
                          maxLength={50}
                          value={guardian.phone}
                          onChange={(event) =>
                            updateGuardian(index, "phone", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className={labelClass}>
                        Adresse e-mail (pour le portail parent)
                        <input
                          type="email"
                          maxLength={255}
                          value={guardian.email}
                          onChange={(event) =>
                            updateGuardian(index, "email", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className={labelClass}>
                        Profession
                        <input
                          maxLength={150}
                          value={guardian.profession}
                          onChange={(event) =>
                            updateGuardian(
                              index,
                              "profession",
                              event.target.value,
                            )
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className={labelClass}>
                        Adresse de résidence
                        <input
                          maxLength={255}
                          value={guardian.address}
                          onChange={(event) =>
                            updateGuardian(index, "address", event.target.value)
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={guardian.is_primary_contact}
                          onChange={(event) =>
                            updateGuardian(
                              index,
                              "is_primary_contact",
                              event.target.checked,
                            )
                          }
                          className="size-4 rounded border-slate-300"
                        />
                        Contact principal
                      </label>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section
              data-step="3"
              hidden={step !== 3}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-[var(--terracotta)]">
                  Étape 4 sur 4
                </p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">
                  Vérification avant enregistrement
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Vérifiez les informations. Le bouton final envoie l’ensemble
                  du formulaire en une fois.
                </p>
              </div>
              <div className="space-y-4">
                <article className="rounded-2xl bg-[var(--background-secondary)] p-5">
                  <h3 className="font-semibold text-slate-900">Élève</h3>
                  <p className="mt-2 text-sm text-slate-700">
                    {student.first_name} {student.last_name} ·{" "}
                    {student.gender === "female"
                      ? "Féminin"
                      : student.gender === "male"
                        ? "Masculin"
                        : student.gender}{" "}
                    · Né(e) le {student.date_of_birth} à {student.birth_place}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {student.nationality}
                    {student.npi && ` · NPI ${student.npi}`}
                  </p>
                </article>
                <article className="rounded-2xl bg-[var(--background-secondary)] p-5">
                  <h3 className="font-semibold text-slate-900">Affectation</h3>
                  <p className="mt-2 text-sm text-slate-700">
                    {value(selectedLevel ?? {}, "cycle")} ·{" "}
                    {value(selectedLevel ?? {}, "name")} ·{" "}
                    {value(
                      classes.find((item) => value(item, "id") === classId) ??
                        {},
                      "name",
                    )}{" "}
                    · {value(activeYear ?? {}, "name")}
                  </p>
                </article>
                <article className="rounded-2xl bg-[var(--background-secondary)] p-5">
                  <h3 className="font-semibold text-slate-900">
                    Responsables ({guardians.length})
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700">
                    {guardians.map((guardian, index) => (
                      <li key={index}>
                        {guardian.first_name} {guardian.last_name} ·{" "}
                        {guardian.phone}
                        {guardian.email && ` · ${guardian.email}`}
                      </li>
                    ))}
                  </ul>
                </article>
              </div>
            </section>

            {error && (
              <p
                role="alert"
                className="rounded-2xl bg-red-50 p-4 text-sm text-red-800"
              >
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep((current) => current - 1);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700"
                >
                  <ArrowLeft aria-hidden="true" className="size-4" /> Précédent
                </button>
              ) : (
                <span className="px-2 text-xs text-slate-500">
                  Toutes les données seront envoyées ensemble.
                </span>
              )}
              {step < steps.length - 1 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--terracotta)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--terracotta-hover)]"
                >
                  Continuer <ArrowRight aria-hidden="true" className="size-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-11 rounded-xl bg-[var(--terracotta)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--terracotta-hover)] disabled:opacity-50"
                >
                  {busy ? "Enregistrement…" : "Enregistrer l’élève"}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
