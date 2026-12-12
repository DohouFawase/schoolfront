"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { schoolApi } from "@/src/core/API/school-api";
import type { WorkspaceField, WorkspaceModule } from "./workspace.registry";

type RecordValue = Record<string, unknown>;

const frenchLabels: Record<string, string> = {
  active: "Actif", inactive: "Inactif", archived: "Archivé", suspended: "Suspendu",
  completed: "Terminé", transferred: "Transféré", withdrawn: "Retiré", pending: "En attente",
  planned: "Planifié", open: "Ouvert", closed: "Clôturé", rejected: "Rejeté", approved: "Approuvé",
  present: "Présent", absent: "Absent", late: "En retard", excused: "Justifié",
  draft: "Brouillon", published: "Publié", generated: "Généré", validated: "Validé",
  paid: "Payé", unpaid: "Impayé", partial: "Partiel", partially_paid: "Partiellement payé",
  reviewed: "Corrigé", accepted: "Accepté", requires_revision: "À modifier",
  registration: "Inscription", tuition: "Scolarité", other: "Autre", female: "Féminin",
  male: "Masculin", undisclosed: "Non renseigné", trimester: "Trimestre", semester: "Semestre",
  custom: "Personnalisé", all: "Tout le monde", parents: "Parents", students: "Élèves",
  staff: "Personnel", cash: "Espèces", mobile_money: "Paiement mobile", bank_transfer: "Virement bancaire",
  card: "Carte bancaire", online: "En ligne", cancelled: "Annulé", cheque: "Chèque",
  not_recorded: "Non enregistré", waived: "Dispensé", done: "Fait", not_done: "Non fait",
  graded: "Noté", exempted: "Dispensé", other_gender: "Autre", on_leave: "En congé", left: "Parti",
  internal: "Dans l’application", pdf: "PDF", xlsx: "Excel", father: "Père", mother: "Mère", guardian: "Tuteur",
  competition: "Classement par concours", dense: "Classement dense", ordinal: "Classement ordinal",
  exclude: "Exclure", require_all: "Tout obligatoire", zero: "Zéro", half_up: "Arrondi supérieur",
  half_down: "Arrondi inférieur", up: "Supérieur", down: "Inférieur", simple_average: "Moyenne simple",
  weighted_average: "Moyenne pondérée", evaluation_coefficients: "Coefficients des évaluations",
  grouped: "Par groupes", trimestrial: "Trimestriel", semestrial: "Semestriel",
};

const frenchFields: Record<string, string> = {
  id: "Identifiant", uuid: "Identifiant", name: "Nom", title: "Titre", code: "Code",
  status: "Statut", type: "Type", description: "Description", amount: "Montant", currency: "Devise",
  school_id: "Établissement", academic_year_id: "Année scolaire", academic_period_id: "Période scolaire",
  school_class_id: "Classe", class_id: "Classe", school_level_id: "Niveau scolaire", student_id: "Élève",
  enrollment_id: "Inscription", subject_id: "Matière", fee_category_id: "Catégorie de frais", fee_id: "Frais",
  homework_id: "Devoir", evaluation_id: "Évaluation", teacher_membership_id: "Enseignant",
  user_id: "Compte", attendance_date: "Date de présence", scheduled_at: "Date prévue", due_at: "Échéance",
  starts_on: "Date de début", ends_on: "Date de fin", created_at: "Créé le", updated_at: "Modifié le",
  first_name: "Prénom", last_name: "Nom de famille", email: "E-mail", phone: "Téléphone",
  school_identifier: "Identifiant scolaire", enrollment_number: "Numéro d’inscription", capacity: "Capacité",
  sequence_number: "Numéro", maximum_score: "Note maximale", coefficient: "Coefficient", late_minutes: "Minutes de retard",
  absence_reason: "Motif de l’absence", building: "Bâtiment", cycle: "Cycle", position: "Ordre",
  is_active: "Actif", allow_submissions: "Rendus autorisés", registration_fee_status: "État des frais d’inscription",
};

function frenchToken(value: string) {
  return frenchLabels[value.toLowerCase()] ?? value;
}

function frenchField(key: string) {
  return frenchFields[key] ?? key.replaceAll("_", " ").replace(/^./, (letter) => letter.toLocaleUpperCase("fr-FR"));
}

function unwrap(value: unknown): RecordValue[] {
  if (Array.isArray(value))
    return value.filter(
      (row): row is RecordValue => !!row && typeof row === "object",
    );
  if (!value || typeof value !== "object") return [];
  const record = value as RecordValue;
  for (const key of ["data", "items", "results"]) {
    const result = record[key];
    if (Array.isArray(result))
      return result.filter(
        (row): row is RecordValue => !!row && typeof row === "object",
      );
    if (result && typeof result === "object") {
      const nested = unwrap(result);
      if (nested.length) return nested;
    }
  }
  return [];
}

function readableValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (Array.isArray(value))
    return value.length ? value.map(readableValue).join(", ") : "—";
  if (typeof value === "object") {
    const entries = Object.entries(value as RecordValue)
      .filter(([key, item]) => key !== "id" && item !== null && item !== undefined && item !== "")
      .map(([key, item]) => `${frenchField(key)} : ${readableValue(item)}`);
    return entries.length ? entries.join(" · ") : "—";
  }
  if (typeof value === "string") {
    if (/^[\[{]/.test(value.trim())) {
      try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed) || (parsed && typeof parsed === "object")) return readableValue(parsed);
      } catch {
        // Keep ordinary text unchanged when it only starts with a bracket.
      }
    }
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime()))
        return new Intl.DateTimeFormat("fr-FR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(date);
    }
  }
  return frenchToken(String(value));
}

function labelFor(row: RecordValue, field: string) {
  return readableValue(row[field]);
}

function relationLabel(value: unknown): string | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const relation = value as RecordValue;
  const name = [relation.first_name, relation.last_name].filter(Boolean).join(" ");
  if (name) return name;
  for (const key of ["name", "full_name", "title", "code", "email", "number", "student_identifier"]) {
    const label = relation[key];
    if (typeof label === "string" || typeof label === "number") return String(label);
  }
  return null;
}

function displayValue(row: RecordValue, field: string) {
  if (field.endsWith("_id")) {
    const relationKeys: Record<string, string[]> = {
      school_level_id: ["school_level", "level"],
      teacher_membership_id: ["teacher_membership", "responsible_teacher"],
      membership_id: ["membership", "teacher", "responsible_teacher"],
      user_id: ["user", "account"],
      class_id: ["school_class", "class"],
      academic_period_id: ["academic_period", "period"],
      evaluation_id: ["evaluation", "exam"],
      homework_id: ["homework", "assignment"],
      fee_id: ["fee"],
    };
    for (const key of relationKeys[field] ?? [field.slice(0, -3)]) {
      const label = relationLabel(row[key]);
      if (label) return label;
    }
    return "—";
  }
  return labelFor(row, field);
}

const relationSources: Record<string, NonNullable<WorkspaceField["optionSource"]>> = {
  student_id: "students",
  academic_year_id: "academic-years",
  school_class_id: "school-classes",
  class_id: "school-classes",
  from_school_class_id: "school-classes",
  to_school_class_id: "school-classes",
  school_level_id: "school-levels",
  room_id: "rooms",
  subject_id: "subjects",
  enrollment_id: "enrollments",
  fee_category_id: "fee-categories",
  fee_id: "fees",
  homework_id: "homework",
  evaluation_id: "exams",
  academic_period_id: "periods",
  teacher_membership_id: "memberships",
  membership_id: "memberships",
  user_id: "accounts",
  uploaded_by_user_id: "accounts",
  cancelled_by_user_id: "accounts",
};

function optionId(source: NonNullable<WorkspaceField["optionSource"]>, row: RecordValue) {
  if (source === "accounts") {
    const user = row.user && typeof row.user === "object" ? row.user as RecordValue : null;
    return user?.id;
  }
  return row.id;
}

function optionText(source: NonNullable<WorkspaceField["optionSource"]>, row: RecordValue): string {
  const user = row.user && typeof row.user === "object" ? (row.user as RecordValue) : null;
  const student = row.student && typeof row.student === "object" ? (row.student as RecordValue) : null;
  const levelValue = row.school_level ?? row.level;
  const level = levelValue && typeof levelValue === "object" ? (levelValue as RecordValue) : null;
  switch (source) {
    case "periods": return String(row.name ?? row.label ?? "Période scolaire");
    case "exams": return String(row.title ?? row.name ?? row.subject ?? "Évaluation");
    case "fees": return String(row.name ?? row.title ?? "Frais scolaire");
    case "homework": return String(row.title ?? row.name ?? "Devoir");
    case "students": return [row.first_name, row.last_name].filter(Boolean).join(" ") + (row.school_identifier ? ` · ${String(row.school_identifier)}` : row.account && typeof row.account === "object" && (row.account as RecordValue).email ? ` · ${String((row.account as RecordValue).email)}` : "");
    case "academic-years": return `${String(row.name ?? "Année scolaire")} · ${frenchToken(String(row.status ?? ""))}`.trim();
    case "school-classes": return `${String(row.name ?? "Classe")}${level?.name ? ` · ${String(level.name)}` : typeof row.level === "string" ? ` · ${row.level}` : ""}`;
    case "school-levels": return `${String(row.name ?? "Niveau")}${row.cycle ? ` · ${String(row.cycle)}` : ""}`;
    case "rooms": return `${String(row.name ?? "Salle")}${row.building ? ` · ${String(row.building)}` : ""}`;
    case "subjects": return `${String(row.name ?? "Matière")}${row.code ? ` · ${String(row.code)}` : ""}`;
    case "enrollments": return `${student ? `${String(student.first_name ?? "")} ${String(student.last_name ?? "")}`.trim() : String(row.enrollment_number ?? "Inscription")}${row.academic_year ? ` · ${String(row.academic_year)}` : ""}${row.school_class ? ` · ${String(row.school_class)}` : ""}`;
    case "fee-categories": return String(row.name ?? "Catégorie de frais");
    case "memberships":
    case "accounts": return `${String(user?.name ?? "Compte membre")}${user?.email ? ` · ${String(user.email)}` : ""}`;
  }
}

function optionPath(source: NonNullable<WorkspaceField["optionSource"]>) {
  return ({
    periods: "periods",
    exams: "exams",
    fees: "fees",
    homework: "homework",
    students: "students",
    "academic-years": "academic-years",
    "school-classes": "classes",
    "school-levels": "levels",
    rooms: "rooms",
    subjects: "subjects",
    enrollments: "enrollments",
    "fee-categories": "fee-categories",
    memberships: "memberships",
    accounts: "memberships",
  })[source];
}

function initialFieldValue(field: WorkspaceField, initial?: RecordValue) {
  const direct = initial?.[field.key];
  if (direct !== undefined && direct !== null && typeof direct !== "object") return direct;
  const nestedKeys: Record<string, string[]> = {
    school_level_id: ["level", "id"],
    teacher_membership_id: ["responsible_teacher", "membership_id"],
    room_id: ["room", "id"],
    school_class_id: ["school_class", "id"],
  };
  let value: unknown = initial;
  for (const key of nestedKeys[field.key] ?? []) {
    if (!value || typeof value !== "object") return "";
    value = (value as RecordValue)[key];
  }
  return value ?? (field.type === "checkbox" ? false : "");
}

function FieldInput({
  field,
  value,
  onChange,
  remoteOptions,
  optionsLoading,
  optionsError,
}: {
  field: WorkspaceField;
  value: unknown;
  onChange: (value: unknown) => void;
  remoteOptions?: { label: string; value: string }[];
  optionsLoading?: boolean;
  optionsError?: string;
}) {
  const common = {
    id: field.key,
    required: field.required,
    className:
      "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500",
  };
  if (field.type === "textarea" || field.type === "json")
    return (
      <textarea
        {...common}
        rows={3}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  if (field.type === "select")
    return (
      <select
        {...common}
        value={String(value ?? "")}
        onChange={(event) => onChange(event.target.value)}
      >
        {field.required ? <option value="">Choisir une option…</option> : <option value="">Aucune sélection</option>}
        {optionsLoading && <option value="" disabled>Chargement des choix…</option>}
        {optionsError && <option value="" disabled>Liste indisponible</option>}
        {(field.optionSource ? remoteOptions : field.options)?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  if (field.type === "checkbox")
    return (
      <input
        id={field.key}
        type="checkbox"
        checked={Boolean(value)}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-2 size-4 accent-blue-700"
      />
    );
  return (
    <input
      {...common}
      type={field.type ?? "text"}
      value={String(value ?? "")}
      onChange={(event) =>
        onChange(
          field.type === "number"
            ? event.target.value === ""
              ? ""
              : Number(event.target.value)
            : event.target.value,
        )
      }
    />
  );
}

function ItemForm({
  fields,
  initial,
  submitLabel,
  onSubmit,
  busy,
  schoolId,
}: {
  fields: WorkspaceField[];
  initial?: RecordValue;
  submitLabel: string;
  onSubmit: (value: RecordValue) => void;
  busy: boolean;
  schoolId: string | number;
}) {
  const [values, setValues] = useState<RecordValue>(() =>
    Object.fromEntries(
      fields.map((field) => [
        field.key,
        initialFieldValue(field, initial),
      ]),
    ),
  );
  const optionFields = fields.filter((field) => field.optionSource);
  const optionQueries = useQueries({
    queries: optionFields.map((field) => ({
      queryKey: ["workspace-options", schoolId, field.optionSource, field.dependsOn ? values[field.dependsOn] || "active" : "all"],
      queryFn: async () => {
        const source = field.optionSource!;
        if (source === "school-classes") {
          let yearId = field.dependsOn ? String(values[field.dependsOn] ?? "") : "";
          if (!yearId) {
            const years = unwrap(await schoolApi.get<unknown>(schoolId, "academic-years"));
            const active = years.find((year) => year.status === "active") ?? years[0];
            yearId = String(active?.id ?? "");
          }
          if (!yearId) return [];
          return unwrap(await schoolApi.get<unknown>(schoolId, "classes", { academic_year_id: yearId }));
        }
        const query = ["students", "enrollments"].includes(source) ? { per_page: 100 } : undefined;
        return unwrap(await schoolApi.get<unknown>(schoolId, optionPath(source), query));
      },
      enabled: Boolean(schoolId),
      staleTime: 60_000,
    })),
  });
  const choices = new Map(optionFields.map((field, index) => {
    const result = optionQueries[index];
    const options = (result?.data ?? []).filter((row) => field.optionSource !== "memberships" || row.status === "active").flatMap((row) => {
      const account = row.user && typeof row.user === "object" ? (row.user as RecordValue) : null;
      const id = field.optionSource === "accounts" ? account?.id : row.id;
      if (typeof id !== "string" && typeof id !== "number") return [];
      return [{ value: String(id), label: optionText(field.optionSource!, row) }];
    });
    return [field.key, { options, loading: result?.isPending ?? true, error: result?.isError ? "Impossible de charger cette liste. Vérifiez vos droits d’accès." : "" }] as const;
  }));
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          const body = Object.fromEntries(
            fields.map((field) => [
              field.key,
              field.type === "json" && values[field.key]
                ? JSON.parse(String(values[field.key]))
                : values[field.key],
            ]),
          );
          onSubmit(body);
        } catch {
          window.alert("Le champ JSON doit contenir une valeur JSON valide.");
        }
      }}
    >
      {fields.map((field) => (
        <label
          key={field.key}
          htmlFor={field.key}
          className={`text-sm font-medium text-slate-700 ${field.type === "textarea" ? "sm:col-span-2" : ""}`}
        >
          {field.label}
          {field.required && <span className="text-red-600"> *</span>}
          <FieldInput
            field={field}
            value={values[field.key]}
            remoteOptions={choices.get(field.key)?.options}
            optionsLoading={choices.get(field.key)?.loading}
            optionsError={choices.get(field.key)?.error}
            onChange={(value) =>
              setValues((current) => ({ ...current, [field.key]: value }))
            }
          />
          {field.hint && (
            <span className="mt-1 block text-xs font-normal text-slate-500">
              {field.hint}
            </span>
          )}
          {choices.get(field.key)?.error && (
            <span className="mt-1 block text-xs font-normal text-amber-700">
              La liste ne peut pas être chargée avec les permissions actuelles.
            </span>
          )}
        </label>
      ))}
      <div className="sm:col-span-2">
        <button
          disabled={busy}
          className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
        >
          {busy ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function recordId(row: RecordValue): string | number | null {
  for (const key of [
    "id",
    "uuid",
    "student_id",
    "teacher_profile_id",
    "parent_profile_id",
  ]) {
    const value = row[key];
    if (typeof value === "string" || typeof value === "number") return value;
  }
  return null;
}

export function WorkspaceResource({ module }: { module: WorkspaceModule }) {
  const { can } = usePermission();
  const tenant = useAppSelector((state) => state.tenant.active);
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<RecordValue | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: ["workspace", tenant?.id, module.key],
    enabled: Boolean(tenant?.id),
    queryFn: async () => {
      if (module.query !== "academic-year")
        return schoolApi.get<unknown>(tenant!.id, module.endpoint);
      const years = unwrap(
        await schoolApi.get<unknown>(tenant!.id, "academic-years"),
      );
      const active =
        years.find(
          (item) => item.is_active === true || item.status === "active",
        ) ?? years[0];
      if (!active?.id) return [];
      return schoolApi.get<unknown>(tenant!.id, module.endpoint, {
        academic_year_id: String(active.id),
      });
    },
  });
  const rows = useMemo(() => unwrap(query.data), [query.data]);
  const relationColumns = [...new Set(Object.keys(rows[0] ?? {}).filter((key) => relationSources[key]))];
  const relationQueries = useQueries({
    queries: relationColumns.map((column) => {
      const source = relationSources[column];
      return {
        queryKey: ["workspace-table-options", tenant?.id, source],
        enabled: Boolean(tenant?.id),
        staleTime: 60_000,
        queryFn: async () => {
          if (["school-classes", "periods", "exams"].includes(source)) {
            const years = unwrap(await schoolApi.get<unknown>(tenant!.id, "academic-years"));
            if (source === "school-classes")
              return (await Promise.all(years.filter((year) => year.id).map((year) => schoolApi.get<unknown>(tenant!.id, "classes", { academic_year_id: String(year.id) })))).flatMap(unwrap);
            const path = source === "periods" ? "periods" : "exams";
            return (await Promise.all(years.filter((year) => year.id).map((year) => schoolApi.get<unknown>(tenant!.id, `academic-years/${encodeURIComponent(String(year.id))}/${path}`)))).flatMap(unwrap);
          }
          const params = ["students", "enrollments"].includes(source) ? { per_page: 100 } : undefined;
          return unwrap(await schoolApi.get<unknown>(tenant!.id, optionPath(source), params));
        },
      };
    }),
  });
  const relationLabels = new Map(relationColumns.map((column, index) => {
    const source = relationSources[column];
    const labels = new Map((relationQueries[index]?.data ?? []).flatMap((item) => {
      const id = optionId(source, item);
      return typeof id === "string" || typeof id === "number"
        ? [[String(id), optionText(source, item)] as const]
        : [];
    }));
    return [column, labels] as const;
  }));
  const create = useMutation({
    mutationFn: (body: RecordValue) =>
      schoolApi.post(tenant!.id, module.endpoint, body),
    onSuccess: () => {
      setError("");
      setShowForm(false);
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      });
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de l’enregistrement.",
      ),
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string | number; body: RecordValue }) =>
      schoolApi.patch(
        tenant!.id,
        `${module.endpoint}/${encodeURIComponent(String(id))}`,
        body,
      ),
    onSuccess: () => {
      setError("");
      setEditing(null);
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      });
    },
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de la mise à jour.",
      ),
  });
  const remove = useMutation({
    mutationFn: (id: string | number) =>
      schoolApi.delete(
        tenant!.id,
        `${module.endpoint}/${encodeURIComponent(String(id))}`,
      ),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: ["workspace", tenant?.id, module.key],
      }),
    onError: (cause) =>
      setError(
        cause instanceof Error ? cause.message : "Échec de la suppression.",
      ),
  });
  const mayCreate = Boolean(
    module.createPermission &&
    can(module.createPermission) &&
    module.fields?.length,
  );
  const mayUpdate = Boolean(
    module.updatePermission &&
    can(module.updatePermission) &&
    module.updateFields?.length,
  );
  const mayDelete = Boolean(
    module.deletePermission && can(module.deletePermission),
  );
  const columns = rows.length
    ? Object.keys(rows[0])
        .filter(
          (key) =>
            !["id", "uuid", "created_at", "updated_at", "deleted_at", "pivot"].includes(key),
        )
        .slice(0, 7)
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
            {tenant?.name ?? "Établissement"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            {module.label}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{module.description}</p>
        </div>
        {mayCreate && (
          <button
            onClick={() => {
              setEditing(null);
              setShowForm((value) => !value);
            }}
            className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
          >
            {showForm ? "Fermer" : `Ajouter`}
          </button>
        )}
      </header>
      {!tenant && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          Aucun établissement actif n’est sélectionné pour cette session.
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}
      {showForm && module.fields && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-900">Nouvel élément</h2>
          <ItemForm
            fields={module.fields}
            schoolId={tenant!.id}
            submitLabel="Enregistrer"
            busy={create.isPending}
            onSubmit={(body) => create.mutate(body)}
          />
        </section>
      )}
      {editing && module.updateFields && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-900">
            Modifier l’élément
          </h2>
          <ItemForm
            key={String(recordId(editing))}
            fields={module.updateFields}
            schoolId={tenant!.id}
            initial={editing}
            submitLabel="Enregistrer les changements"
            busy={update.isPending}
            onSubmit={(body) => {
              const id = recordId(editing);
              if (id !== null) update.mutate({ id, body });
            }}
          />
        </section>
      )}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {query.isPending ? (
          <div className="p-8 text-sm text-slate-500">
            Chargement des données…
          </div>
        ) : query.isError ? (
          <div className="p-8">
            <p className="font-medium text-slate-900">
              Les données n’ont pas pu être chargées.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {query.error instanceof Error
                ? query.error.message
                : "Vérifiez la connexion et les permissions de votre compte."}
            </p>
            <button
              onClick={() => void query.refetch()}
              className="mt-4 text-sm font-semibold text-blue-800"
            >
              Réessayer
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-slate-800">
              Aucun élément à afficher
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Les données apparaîtront ici après leur création dans
              l’établissement.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {columns.map((column) => (
                    <th key={column} className="px-4 py-3 font-semibold">
                      {frenchField(column)}
                    </th>
                  ))}
                  {(mayUpdate || mayDelete) && (
                    <th className="px-4 py-3">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, index) => (
                  <tr
                    key={String(recordId(row) ?? index)}
                    className="text-slate-700"
                  >
                    {columns.map((column) => (
                      <td key={column} className="max-w-64 px-4 py-3 align-top">
                        <span className="line-clamp-2 break-words">
                          {column.endsWith("_id")
                            ? column === "school_id"
                              ? tenant?.name ?? "—"
                              : relationLabel(row[column.slice(0, -3)]) ?? relationLabels.get(column)?.get(String(row[column])) ?? displayValue(row, column)
                            : displayValue(row, column)}
                        </span>
                      </td>
                    ))}
                    {(mayUpdate || mayDelete) && (
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex gap-3">
                          {mayUpdate && module.updateFields && (
                            <button
                              onClick={() => {
                                setShowForm(false);
                                setEditing(row);
                              }}
                              className="font-medium text-blue-800"
                            >
                              Modifier
                            </button>
                          )}
                          {mayDelete && (
                            <button
                              disabled={remove.isPending}
                              onClick={() => {
                                const id = recordId(row);
                                if (
                                  id !== null &&
                                  window.confirm("Supprimer cet élément ?")
                                )
                                  remove.mutate(id);
                              }}
                              className="font-medium text-red-700 disabled:opacity-50"
                            >
                              Supprimer
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-slate-400">
        Les accès sont déterminés par les permissions Laravel du compte et de
        l’établissement actif.
      </p>
    </div>
  );
}
