"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";

const cardClass = "group rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-300 hover:shadow-md";

export function SettingsHome() {
  const { kind, status } = useAuth();
  const { can } = usePermission();
  const school = useAppSelector((state) => state.tenant.active);

  if (status === "unknown" || status === "loading") {
    return <main className="mx-auto max-w-5xl animate-pulse px-5 py-10"><div className="h-48 rounded-3xl bg-white" /></main>;
  }

  const isAccount = kind === "parent" || kind === "student";
  const canManageSchool = kind === "staff" && (
    can("schools.update") ||
    can("grades.settings.manage") ||
    can("academics.years.update") ||
    can("parents.manage")
  );

  return (
    <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-7">
        <div>
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Tableau de bord</Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{school?.name ?? "Mon compte"}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">{isAccount ? "Mes préférences" : "Configuration"}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">{isAccount ? "Personnalisez la façon dont vous recevez les informations liées à votre compte." : "Les réglages disponibles dépendent des permissions de votre compte. Les changements sont enregistrés dans l’établissement actif."}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {kind === "staff" && can("schools.update") && <Link href="/dashboard/settings/school" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Établissement</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Profil et coordonnées</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Modifiez le nom, l’adresse, les coordonnées, le directeur et les informations du fondateur ou promoteur.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Modifier le profil <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {kind && <Link href="/dashboard/settings/account" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Compte personnel</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Profil et sécurité</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Consultez et modifiez les informations de votre profil, puis changez votre mot de passe.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Gérer mon compte <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {canManageSchool && can("schools.update") && <Link href="/dashboard/settings/access" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Comptes élèves</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Accès et authentification</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Activez les comptes élèves, choisissez leur identifiant de connexion et gérez le changement de mot de passe temporaire.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Gérer les accès <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {canManageSchool && can("grades.settings.manage") && <Link href="/dashboard/grades/settings" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Scolarité</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Règles de notation</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Configurez les barèmes, les calculs de moyenne, les types d’évaluation, les arrondis et le classement.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Configurer les règles <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {kind === "staff" && can("academics.years.update") && <Link href="/dashboard/settings/academics" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Année scolaire</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Règles et passage</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Définissez les seuils de réussite, le poids des périodes, les arrondis et les conditions de passage.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Configurer l’année <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {kind === "staff" && can("parents.manage") && <Link href="/dashboard/settings/parent-access" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Données familiales</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Accès parent-enfant</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Choisissez quelles informations chaque responsable peut consulter pour chaque enfant.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Gérer les autorisations <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}

          {kind && <Link href="/dashboard/settings/notifications" className={cardClass}>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Notifications</p>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">Canaux de réception</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Choisissez les notifications à recevoir dans votre espace et celles à envoyer par e-mail.</p>
            <span className="mt-5 inline-flex items-center text-sm font-semibold text-blue-800">Gérer mes notifications <ArrowRight aria-hidden="true" className="ml-2 size-4 transition group-hover:translate-x-1" /></span>
          </Link>}
        </div>

        {kind === "staff" && !canManageSchool && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">Aucun réglage d’établissement n’est associé aux permissions de ce compte. Contactez l’administration si un accès est nécessaire.</div>}
      </div>
    </main>
  );
}
