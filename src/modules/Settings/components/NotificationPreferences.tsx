"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { useAppSelector } from "@/src/store/hooks";
import { getNotificationPreferences, saveNotificationPreference } from "../settings.service";
import type { AccountSettingsKind, NotificationCategory, NotificationChannel, NotificationPreferencesResponse } from "../settings.types";

const labels: Record<NotificationCategory, { title: string; description: string }> = {
  attendance: { title: "Présences et retards", description: "Absences, retards et justificatifs." },
  grades: { title: "Notes et bulletins", description: "Nouvelles notes, moyennes et bulletins disponibles." },
  homework: { title: "Devoirs", description: "Nouveaux devoirs et informations de suivi." },
  finance: { title: "Paiements et frais", description: "Rappels et informations financières." },
  announcements: { title: "Annonces", description: "Messages et annonces de l’établissement." },
};

export function NotificationPreferences() {
  const { kind } = useAuth();
  const school = useAppSelector((state) => state.tenant.active);
  const [data, setData] = useState<NotificationPreferencesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!kind || kind === "staff" && !school) return;
    getNotificationPreferences(kind as AccountSettingsKind, school?.id)
      .then(setData)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger les préférences."))
      .finally(() => setLoading(false));
  }, [kind, school]);

  function toggle(category: NotificationCategory, channel: NotificationChannel, checked: boolean) {
    setData((current) => current ? { ...current, preferences: current.preferences.map((preference) => preference.notification_type !== category ? preference : {
      ...preference,
      channels: checked ? [...new Set([...preference.channels, channel])] : preference.channels.filter((item) => item !== channel),
    }) } : current);
    setSaved(false);
  }

  async function save() {
    if (!data || !kind || kind === "staff" && !school) return;
    setSaving(true); setError(""); setSaved(false);
    try {
      for (const preference of data.preferences) await saveNotificationPreference(kind as AccountSettingsKind, preference.notification_type, preference.channels, school?.id);
      setSaved(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer les préférences."); }
    finally { setSaving(false); }
  }

  return <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12"><div className="mx-auto max-w-4xl space-y-6">
    <div><Link href="/dashboard/settings" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Préférences</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">{school?.name ?? "Mon compte"}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Notifications</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Choisissez pour chaque sujet si vous voulez recevoir les notifications dans votre espace, par e-mail, ou par les deux moyens.</p></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}{saved && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">Vos préférences sont enregistrées.</p>}
    {loading || !data ? <div className="h-80 animate-pulse rounded-3xl bg-white" /> : <section className="divide-y divide-slate-100 rounded-3xl border border-slate-200 bg-white px-6 shadow-sm sm:px-8">
      {data.preferences.map((preference) => <div key={preference.notification_type} className="grid gap-4 py-5 sm:grid-cols-[1fr_auto_auto] sm:items-center"><div><h2 className="font-medium text-slate-900">{labels[preference.notification_type].title}</h2><p className="mt-1 text-sm text-slate-500">{labels[preference.notification_type].description}</p></div>{(["internal", "email"] as const).map((channel) => <label key={channel} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={preference.channels.includes(channel)} onChange={(event) => toggle(preference.notification_type, channel, event.target.checked)} />{channel === "internal" ? "Dans mon espace" : "Par e-mail"}</label>)}</div>)}
    </section>}
    <div className="flex justify-end"><button type="button" disabled={loading || !data || saving} onClick={() => void save()} className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-50">{saving ? "Enregistrement…" : "Enregistrer mes préférences"}</button></div>
  </div></main>;
}
