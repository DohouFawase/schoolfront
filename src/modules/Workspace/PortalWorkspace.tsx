"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { portalApi } from "@/src/core/API/school-api";
import { useAuth } from "@/src/core/Auth/use-auth";

type PortalRow = Record<string, unknown>;
type Child = {
  id: string | number;
  first_name: string;
  last_name: string;
  permissions: string[];
};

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
}: {
  title: string;
  data: unknown;
  busy: boolean;
  error?: string;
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
  const fields = Object.keys(rows[0])
    .filter((key) => !["created_at", "updated_at", "pivot"].includes(key))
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
                  {field.replaceAll("_", " ")}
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
                      {typeof row[field] === "object" && row[field] !== null
                        ? JSON.stringify(row[field])
                        : String(row[field] ?? "—")}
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
  "finance",
  "homework",
  "journal",
  "documents",
];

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
                              : "Notes"}
                </button>
              ))}
            </nav>
            {resource ? (
              <DataPanel
                title={`${selectedChild?.first_name} ${selectedChild?.last_name} · ${resource}`}
                data={parentQuery.data}
                busy={parentQuery.isPending}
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
        error={studentQuery.isError ? studentQuery.error.message : undefined}
      />
    </div>
  );
}
