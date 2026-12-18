"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import {
  getSchoolAccessSettings,
  saveSchoolAccessSettings,
} from "../settings.service";
import type { SchoolAccessSettings } from "../settings.types";

const options: {
  key: keyof SchoolAccessSettings;
  title: string;
  description: string;
}[] = [
  {
    key: "student_accounts_enabled",
    title: "Comptes élèves actifs",
    description: "Autorise les élèves à se connecter à leur espace.",
  },
  {
    key: "student_identifier_login_enabled",
    title: "Connexion par identifiant scolaire",
    description:
      "Permet à l’élève d’utiliser l’identifiant fourni par l’établissement.",
  },
  {
    key: "student_email_login_enabled",
    title: "Connexion par adresse e-mail",
    description:
      "Permet à l’élève d’utiliser l’adresse e-mail associée à son compte.",
  },
  {
    key: "temporary_password_change_required",
    title: "Changer le mot de passe temporaire",
    description:
      "Demande un nouveau mot de passe à la première connexion avec un mot de passe provisoire.",
  },
  {
    key: "homework_submissions_enabled",
    title: "Dépôt des devoirs en ligne",
    description:
      "Autorise les élèves à envoyer leurs devoirs depuis leur espace.",
  },
];

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${checked ? "bg-blue-800" : "bg-slate-300"}`}
    >
      <span
        className={`inline-block size-5 rounded-full bg-white shadow transition ${checked ? "translate-x-6" : "translate-x-1"}`}
      />
    </button>
  );
}

export function SchoolAccessSettings() {
  const { kind, status } = useAuth();
  const school = useAppSelector((state) => state.tenant.active);
  const { can } = usePermission();
  const [settings, setSettings] = useState<SchoolAccessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!school) return;
    getSchoolAccessSettings(school.id)
      .then(setSettings)
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Impossible de charger les réglages.",
        ),
      )
      .finally(() => setLoading(false));
  }, [school]);

  async function save() {
    if (!school || !settings || !can("schools.update")) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      setSettings(await saveSchoolAccessSettings(school.id, settings));
      setSaved(true);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Impossible d’enregistrer les réglages.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (status === "unknown" || status === "loading")
    return (
      <main className="mx-auto max-w-4xl animate-pulse p-6">
        <div className="h-80 rounded-3xl bg-white" />
      </main>
    );
  if (kind !== "staff" || !can("schools.update"))
    return (
      <main className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl bg-amber-50 p-5 text-amber-900">
          Vous n’avez pas le droit de modifier ces paramètres.
        </div>
      </main>
    );
  if (!school)
    return (
      <main className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl bg-amber-50 p-5 text-amber-900">
          Aucun établissement actif n’est sélectionné.
        </div>
      </main>
    );

  return (
    <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Link
            href="/dashboard/settings"
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> Configuration
          </Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">
            {school.name}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Accès des élèves
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Ces réglages définissent les moyens de connexion des élèves et les
            fonctions disponibles dans leur espace.
          </p>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            {error}
          </p>
        )}
        {saved && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            Les paramètres ont été enregistrés.
          </p>
        )}
        {loading || !settings ? (
          <div className="h-80 animate-pulse rounded-3xl bg-white" />
        ) : (
          <section className="divide-y divide-slate-100 rounded-3xl border border-slate-200 bg-white px-6 shadow-sm sm:px-8">
            {options.map((option) => (
              <div
                key={option.key}
                className="flex items-center justify-between gap-6 py-5"
              >
                <div>
                  <h2 className="font-medium text-slate-900">{option.title}</h2>
                  <p className="mt-1 text-sm leading-5 text-slate-500">
                    {option.description}
                  </p>
                </div>
                <Toggle
                  label={option.title}
                  checked={settings[option.key]}
                  onChange={(checked) =>
                    setSettings((current) =>
                      current ? { ...current, [option.key]: checked } : current,
                    )
                  }
                />
              </div>
            ))}
          </section>
        )}
        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading || !settings || saving}
            onClick={() => void save()}
            className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-50"
          >
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </main>
  );
}
