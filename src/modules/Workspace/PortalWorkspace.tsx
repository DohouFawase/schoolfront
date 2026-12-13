"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { portalApi } from "@/src/core/API/school-api";
import { useAuth } from "@/src/core/Auth/use-auth";
import { frenchField, readableValue } from "./display-format";
import { frenchFeatureValue } from "./feature-display";

type PortalRow = Record<string, unknown>;
type Child = {
  id: string | number;
  first_name: string;
  last_name: string;
  permissions: string[];
};

function portalValue(row: PortalRow, field: string, moduleKey: string): string {
  const translate = (value: string) => frenchFeatureValue(value, moduleKey);
  if (!field.endsWith("_id")) return readableValue(row[field], translate);
  const aliases: Record<string, string[]> = {
    student_id: ["student"], school_class_id: ["school_class", "class"], class_id: ["class", "school_class"],
    academic_year_id: ["academic_year"], academic_period_id: ["academic_period", "period"],
    subject_id: ["subject"], enrollment_id: ["enrollment"], homework_id: ["homework"],
  };
  const relationKeys = aliases[field] ?? [field.slice(0, -3)];
  for (const key of relationKeys) {
    const relation = row[key];
    if (!relation || typeof relation !== "object" || Array.isArray(relation)) continue;
    const label = readableValue(relation, translate);
    if (label !== "—") return label;
  }
  return "—";
}

function rowsOf(value: unknown): PortalRow[] {
  if (Array.isArray(value))
    return value.filter(
      (item): item is PortalRow => Boolean(item) && typeof item === "object",
    );
  if (value && typeof value === "object") {
    const data = (value as PortalRow).data;
    if (Array.isArray(data))
      return data.filter(
        (item): item is PortalRow => Boolean(item) && typeof item === "object",
      );
  }
  return [];
}

function DataPanel({
  title,
  data,
  busy,
  error,
  moduleKey,
}: {
  title: string;
  data: unknown;
  busy: boolean;
  error?: string;
  moduleKey: string;
}) {
  const rows = rowsOf(data);
  if (busy)
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Chargement…
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800"
      >
        {error}
      </div>
    );
  if (!rows.length)
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">
          Aucune donnée disponible pour le moment.
        </p>
      </div>
    );
  if (moduleKey === "timetable") {
    const slots: PortalRow[] = rows.flatMap((timetable): PortalRow[] => rowsOf(timetable.slots).map((slot): PortalRow => ({
      ...slot,
      timetable_name: timetable.name,
    }))).sort((a, b) => Number(a.day_of_week) - Number(b.day_of_week) || String(a.starts_at).localeCompare(String(b.starts_at)));
    if (!slots.length) return <div className="rounded-2xl border border-slate-200 bg-white p-8"><h2 className="font-semibold text-slate-900">{title}</h2><p className="mt-2 text-sm text-slate-500">Aucun cours publié pour le moment.</p></div>;
    const days = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
    return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><header className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">{title}</h2></header><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Jour", "Heure", "Matière", "Salle"].map((field) => <th key={field} className="px-4 py-3">{field}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{slots.map((slot, index) => <tr key={String(slot.id ?? index)}><td className="px-4 py-3">{days[Number(slot.day_of_week)] ?? "—"}</td><td className="px-4 py-3">{String(slot.starts_at ?? "").slice(0, 5)}–{String(slot.ends_at ?? "").slice(0, 5)}</td><td className="px-4 py-3">{portalValue(slot, "subject_id", moduleKey)}</td><td className="px-4 py-3">{String(slot.room ?? "—")}</td></tr>)}</tbody></table></div></section>;
  }
  if (moduleKey === "grades") {
    return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><header className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">{title}</h2></header><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{["Évaluation", "Matière", "Période", "Note", "Commentaire", "Date"].map((field) => <th key={field} className="px-4 py-3">{field}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row, index) => { const evaluation = row.evaluation && typeof row.evaluation === "object" ? row.evaluation as PortalRow : {}; return <tr key={String(row.id ?? index)}><td className="px-4 py-3">{String(evaluation.name ?? "Évaluation")}</td><td className="px-4 py-3">{String(evaluation.subject ?? "—")}</td><td className="px-4 py-3">{String(evaluation.period ?? "—")}</td><td className="px-4 py-3 font-semibold">{row.mark_status === "graded" ? `${String(row.score ?? "—")} / ${String(row.maximum_score ?? "—")}` : readableValue(row.mark_status, (value) => frenchFeatureValue(value, moduleKey))}</td><td className="max-w-72 px-4 py-3">{String(row.teacher_comment ?? "—")}</td><td className="px-4 py-3">{readableValue(row.recorded_at)}</td></tr>; })}</tbody></table></div></section>;
  }
  const fields = Object.keys(rows[0])
    .filter((key) => !["id", "uuid", "created_at", "updated_at", "pivot"].includes(key))
    .slice(0, 8);
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold text-slate-900">{title}</h2>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              {fields.map((field) => (
                <th key={field} className="px-4 py-3">
                  {frenchField(field)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => (
              <tr key={String(row.id ?? index)}>
                {fields.map((field) => (
                  <td
                    key={field}
                    className="max-w-64 px-4 py-3 align-top text-slate-700"
                  >
                    <span className="line-clamp-3 break-words">
                      {portalValue(row, field, moduleKey)}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ParentNotificationPanel({ data, busy, error }: { data: unknown; busy: boolean; error?: string }) {
  if (busy) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Chargement des notifications…</div>;
  if (error) return <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</p>;
  const notifications = rowsOf(data);
  if (!notifications.length) return <div className="rounded-2xl border border-slate-200 bg-white p-8"><h2 className="font-semibold text-slate-900">Notifications</h2><p className="mt-2 text-sm text-slate-500">Aucune notification pour le moment.</p></div>;
  return <section className="space-y-3">{notifications.map((notification, index) => {
    const detail = notification.data && typeof notification.data === "object" ? notification.data as PortalRow : {};
    return <article key={String(notification.id ?? index)} className={`rounded-2xl border bg-white p-5 ${notification.read_at ? "border-slate-200" : "border-blue-200 ring-1 ring-blue-100"}`}><div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold text-slate-900">{String(detail.title ?? "Information de l’établissement")}</h2><time className="text-xs text-slate-500">{readableValue(notification.created_at)}</time></div><p className="mt-2 text-sm text-slate-700">{String(detail.message ?? "Une nouvelle information est disponible.")}</p>{detail.subject !== undefined && detail.subject !== null && <p className="mt-2 text-sm font-medium text-blue-900">{String(detail.subject)}{detail.score !== undefined ? ` · ${String(detail.score)} / ${String(detail.maximum_score ?? "")}` : ""}</p>}</article>;
  })}</section>;
}

const studentResources = [
  { key: "dashboard", label: "Vue d’ensemble", title: "Mon tableau de bord" },
  { key: "profile", label: "Mon profil", title: "Mon profil" },
  { key: "grades", label: "Mes notes", title: "Mes notes validées" },
  { key: "bulletins", label: "Mes bulletins", title: "Mes bulletins publiés" },
  { key: "attendance", label: "Présences", title: "Mes présences" },
  { key: "timetable", label: "Emploi du temps", title: "Mon emploi du temps" },
  { key: "homework", label: "Devoirs", title: "Mes devoirs" },
  { key: "journal", label: "Journal de classe", title: "Journal de classe" },
  { key: "documents", label: "Documents", title: "Mes documents" },
  { key: "notifications", label: "Notifications", title: "Mes notifications" },
];
const parentResources = [
  "grades",
  "bulletins",
  "attendance",
  "timetable",
  "finance",
  "homework",
  "journal",
  "documents",
];

const portalResourceLabels: Record<string, string> = {
  dashboard: "Vue d’ensemble", profile: "Profil", grades: "Notes", bulletins: "Bulletins",
  attendance: "Présences", timetable: "Emploi du temps", homework: "Devoirs", journal: "Journal de classe",
  documents: "Documents", notifications: "Notifications", finance: "Paiements",
};

export function PortalWorkspace() {
  const { kind } = useAuth();
  const [resource, setResource] = useState("dashboard");
  const [childId, setChildId] = useState<string>("");
  const childrenQuery = useQuery({
    queryKey: ["parent", "children"],
    queryFn: () => portalApi.get<Child[]>("parent", "children"),
    enabled: kind === "parent",
  });
  const children = Array.isArray(childrenQuery.data) ? childrenQuery.data : [];
  const selectedChild =
    children.find((child) => String(child.id) === childId) ?? children[0];
  const studentKey = kind === "student" ? resource : "";
  const studentQuery = useQuery({
    queryKey: ["student-portal", studentKey],
    queryFn: () => portalApi.get<unknown>("student", studentKey),
    enabled: kind === "student",
  });
  const allowedParentResources = selectedChild
    ? parentResources.filter((name) => selectedChild.permissions.includes(name))
    : [];
  const parentResource =
    kind === "parent" &&
    selectedChild &&
    allowedParentResources.includes(resource)
      ? resource
      : "";
  const parentQuery = useQuery({
    queryKey: ["parent-portal", selectedChild?.id, parentResource],
    queryFn: () =>
      portalApi.get<unknown>(
        "parent",
        `children/${encodeURIComponent(String(selectedChild!.id))}/${parentResource}`,
      ),
    enabled: Boolean(parentResource && selectedChild),
  });
  const parentNotificationsQuery = useQuery({
    queryKey: ["parent-notifications"],
    queryFn: () => portalApi.get<unknown>("parent", "notifications"),
    enabled: kind === "parent",
  });

  if (kind === "parent")
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
        <header>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
            Espace parent
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">
            Suivi des enfants
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Les informations affichées respectent les accès accordés par
            l’établissement.
          </p>
        </header>
        {childrenQuery.isError ? (
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
          >
            {childrenQuery.error.message}
          </p>
        ) : childrenQuery.isPending ? (
          <p className="text-sm text-slate-500">Chargement des enfants…</p>
        ) : children.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Aucun enfant n’est actuellement lié à ce compte dans
            l’établissement.
          </div>
        ) : (
          <>
            <label className="block max-w-md text-sm font-medium text-slate-700">
              Enfant
              <select
                value={selectedChild ? String(selectedChild.id) : ""}
                onChange={(event) => {
                  setChildId(event.target.value);
                  setResource("");
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
              >
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.first_name} {child.last_name}
                  </option>
                ))}
              </select>
            </label>
            <nav
              aria-label="Suivi de l’enfant"
              className="flex flex-wrap gap-2"
            >
              {allowedParentResources.map((item) => (
                <button
                  key={item}
                  onClick={() => setResource(item)}
                  className={`rounded-full px-4 py-2 text-sm font-medium capitalize ${resource === item ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"}`}
                >
                  {item === "bulletins"
                    ? "Bulletins"
                    : item === "attendance"
                      ? "Présences"
                      : item === "journal"
                        ? "Journal de classe"
                        : item === "homework"
                          ? "Devoirs"
                          : item === "finance"
                            ? "Paiements"
                            : item === "documents"
                              ? "Documents"
                              : item === "timetable"
                                ? "Emploi du temps"
                              : "Notes"}
                </button>
              ))}
              <button onClick={() => setResource("notifications")} className={`rounded-full px-4 py-2 text-sm font-medium ${resource === "notifications" ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"}`}>Notifications</button>
            </nav>
            {resource === "notifications" ? (
              <ParentNotificationPanel data={parentNotificationsQuery.data} busy={parentNotificationsQuery.isPending} error={parentNotificationsQuery.isError ? parentNotificationsQuery.error.message : undefined} />
            ) : resource ? (
              <DataPanel
                title={`${selectedChild?.first_name} ${selectedChild?.last_name} · ${portalResourceLabels[resource] ?? resource}`}
                data={parentQuery.data}
                busy={parentQuery.isPending}
                moduleKey={resource}
                error={
                  parentQuery.isError ? parentQuery.error.message : undefined
                }
              />
            ) : (
              <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Choisissez une rubrique pour consulter le suivi de cet enfant.
              </p>
            )}
          </>
        )}
      </div>
    );

  const selected =
    studentResources.find((item) => item.key === resource) ??
    studentResources[0];
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
          Espace élève
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          Mon espace scolaire
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Notes et bulletins publiés, présences, devoirs et informations de
          l’établissement.
        </p>
      </header>
      <nav aria-label="Rubriques élève" className="flex flex-wrap gap-2">
        {studentResources.map((item) => (
          <button
            key={item.key}
            onClick={() => setResource(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-medium ${resource === item.key ? "bg-blue-800 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"}`}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <DataPanel
        title={selected.title}
        data={studentQuery.data}
        busy={studentQuery.isPending}
        moduleKey={selected.key}
        error={studentQuery.isError ? studentQuery.error.message : undefined}
      />
    </div>
  );
}
