"use client";

import { useAuth } from "@/src/core/Auth/use-auth";
import Link from "next/link";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { useQuery } from "@tanstack/react-query";
import { schoolApi } from "@/src/core/API/school-api";
import { FinanceDashboard } from "@/src/modules/Finance";
import { workspaceModules } from "@/src/modules/Workspace/workspace.registry";
import {
  ArrowRight,
  Banknote,
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  CheckSquare,
  FileText,
  School,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

const accountLabels = {
  staff: "Personnel",
  student: "Élève",
  parent: "Parent",
} as const;

const roleLabels: Record<string, string> = {
  "School Admin": "Administrateur de l’école",
  "Super Admin": "Super administrateur",
  Accountant: "Comptable",
  Secretary: "Secrétaire",
  Censeur: "Censeur",
  Surveillant: "Surveillant",
  Teacher: "Enseignant",
  Student: "Élève",
  Parent: "Parent",
  Director: "Directeur",
};

const quickLinkIcons: Record<string, LucideIcon> = {
  "academic-years": CalendarDays,
  students: UsersRound,
  enrollments: FileText,
  teachers: School,
  parents: UsersRound,
  classes: School,
  timetables: CalendarDays,
  subjects: BookOpen,
  attendance: CheckSquare,
  fees: Banknote,
  payments: Banknote,
  homework: BookOpen,
  documents: FileText,
  notifications: Bell,
  "school-levels": School,
  "finance-report": ChartNoAxesCombined,
  "attendance-report": ChartNoAxesCombined,
};

export default function DashboardPage() {
  const { status, user, kind, roles, permissions } = useAuth();
  const { can } = usePermission();
  const tenant = useAppSelector((state) => state.tenant.active);
  const schoolDashboard = useQuery({
    queryKey: ["school-dashboard", tenant?.id],
    queryFn: () => schoolApi.get<{ counts?: Record<string, number>; active_academic_year?: { name?: string } | null }>(tenant!.id, "dashboard"),
    enabled: kind === "staff" && Boolean(tenant?.id) && can("schools.view"),
  });

  if (status === "unknown" || status === "loading") {
    return (
      <main className="min-h-dvh bg-[var(--background)] px-5 py-10 sm:px-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-5">
          <div className="h-48 rounded-3xl bg-white shadow-sm" />
          <div className="h-36 rounded-3xl bg-white shadow-sm" />
        </div>
      </main>
    );
  }

  if (!user || !kind) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-5">
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">Session non disponible</h1>
          <p className="mt-2 text-sm text-slate-600">Reconnectez-vous pour accéder à votre espace.</p>
          <a href="/login" className="mt-5 inline-flex rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white">Se connecter</a>
        </div>
      </main>
    );
  }

  const displayRoles = roles.length ? roles.map((role) => roleLabels[role] ?? role) : [accountLabels[kind]];
  const visiblePermissions = permissions.slice(0, 8);
  const quickLinks = workspaceModules
    .filter((module) => can(module.permission))
    .slice(0, 4);

  if (kind === "staff" && roles.includes("Accountant")) return <FinanceDashboard />;

  return (
    <main className="page-container">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[var(--navy)] p-7 text-white shadow-lg sm:p-9">
          <div className="relative">
            <p className="text-sm font-medium text-blue-200">{tenant?.name ?? "OMO ILÉ ÌWÉ"}</p>
            <h1 className="mt-4 text-[28px] font-semibold tracking-tight sm:text-[32px]">
              Bonjour {user.name || "et bienvenue"}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100/85 sm:text-base">
              Bienvenue dans votre espace. Voici votre profil et les accès associés à votre compte.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-full bg-white/10 px-3.5 py-2 text-sm font-medium">{accountLabels[kind]}</span>
              {displayRoles.map((role) => (
                <span key={role} className="rounded-full border border-white/20 px-3.5 py-2 text-sm font-medium">{role}</span>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-5 md:grid-cols-[0.85fr_1.15fr]">
          <article className="surface-card p-6 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Mon profil</p>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">{user.name}</h2>
            <p className="mt-1 break-all text-sm text-slate-500">{user.email ?? "Adresse e-mail non renseignée"}</p>
            <dl className="mt-6 space-y-4 border-t border-slate-100 pt-5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Fonction</dt>
                <dd className="text-right font-medium text-slate-800">{displayRoles.join(", ")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Type de compte</dt>
                <dd className="font-medium text-slate-800">{accountLabels[kind]}</dd>
              </div>
              {tenant && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Établissement</dt>
                  <dd className="text-right font-medium text-slate-800">{tenant.name}</dd>
                </div>
              )}
            </dl>
          </article>

          <article className="surface-card p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Accès du compte</p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">Permissions</h2>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-800">
                {permissions.length} au total
              </span>
            </div>
            {permissions.length ? (
              <>
                <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                  {visiblePermissions.map((permission) => (
                    <li key={permission} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
                      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span className="break-all">{permission}</span>
                    </li>
                  ))}
                </ul>
                {permissions.length > visiblePermissions.length && (
                  <details className="mt-4 rounded-xl border border-slate-200 px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium text-blue-800">
                      Voir toutes les permissions ({permissions.length})
                    </summary>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {permissions.slice(visiblePermissions.length).map((permission) => (
                        <li key={permission} className="text-sm text-slate-600">{permission}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            ) : (
              <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Aucune permission spécifique n’est associée à ce compte dans ce contexte.
              </p>
            )}
          </article>
        </section>

        {kind === "staff" && can("schools.view") && (
          <section className="surface-card p-6 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-slate-400">Repères de l’établissement</p><h2 className="mt-2 text-xl font-semibold text-slate-900">Indicateurs clés</h2></div>
              {schoolDashboard.data?.active_academic_year?.name && <p className="text-sm text-slate-600">Année active : <span className="font-semibold text-slate-900">{schoolDashboard.data.active_academic_year.name}</span></p>}
            </div>
            {schoolDashboard.isPending ? <p className="mt-5 text-sm text-slate-500">Chargement des indicateurs…</p> : schoolDashboard.isError ? <p className="mt-5 text-sm text-slate-600">Les indicateurs ne sont pas disponibles pour le moment.</p> : <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(schoolDashboard.data?.counts ?? {}).map(([key, value]) => <div key={key} className="rounded-2xl bg-slate-50 p-4"><dt className="text-sm capitalize text-slate-500">{key.replaceAll("_", " ")}</dt><dd className="mt-2 text-2xl font-semibold text-slate-900">{value}</dd></div>)}</dl>}
          </section>
        )}

        {kind === "staff" && quickLinks.length > 0 && (
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-[var(--text-muted)]">Raccourcis</p><h2 className="mt-1 text-lg font-semibold text-[var(--text)]">Accès rapides</h2></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {quickLinks.map((module) => { const QuickIcon = quickLinkIcons[module.key] ?? School; return <Link key={module.key} href={`/dashboard/${module.key}`} className="surface-card group p-5 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"><span className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]"><QuickIcon aria-hidden="true" className="size-5" strokeWidth={1.7} /></span><h3 className="mt-4 text-sm font-semibold text-[var(--text)]">{module.label}</h3><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{module.description}</p><span className="mt-4 inline-flex items-center text-xs font-semibold text-[var(--primary)]">Ouvrir <ArrowRight aria-hidden="true" className="ml-1 size-3.5 transition-transform group-hover:translate-x-1" /></span></Link>; })}
            </div>
          </section>
        )}

        {(kind === "parent" || kind === "student" || can("schools.update") || can("grades.settings.manage")) && (
          <Link href="/dashboard/settings" className="group flex items-center justify-between gap-5 rounded-[var(--radius-xl)] border border-blue-100 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md sm:p-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{kind === "parent" || kind === "student" ? "Mon compte" : "Administration scolaire"}</p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900">{kind === "parent" || kind === "student" ? "Mes préférences" : "Configuration"}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{kind === "parent" || kind === "student" ? "Choisissez comment recevoir les informations de l’établissement." : "Gérez les règles scolaires et les options de connexion des élèves."}</p>
            </div>
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-800 transition group-hover:translate-x-1"><ArrowRight className="size-5" /></span>
          </Link>
        )}
      </div>
    </main>
  );
}
