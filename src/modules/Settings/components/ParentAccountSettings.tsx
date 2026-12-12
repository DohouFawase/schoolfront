"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { useAppDispatch } from "@/src/store/hooks";
import { authUserUpdated } from "@/src/store/slices/auth.slice";
import { changeParentPassword, getParentProfile, saveParentProfile } from "../settings.service";
import type { ParentAccountProfile } from "../settings.types";

const fieldClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100";
const labelClass = "block text-sm font-medium text-slate-700";

export function ParentAccountSettings() {
  const { kind, status } = useAuth();
  const dispatch = useAppDispatch();
  const [profile, setProfile] = useState<ParentAccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState({ current_password: "", password: "", password_confirmation: "" });

  useEffect(() => {
    if (status === "unknown" || status === "loading" || kind !== "parent") return;
    getParentProfile().then(setProfile).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger votre profil.")).finally(() => setLoading(false));
  }, [kind, status]);

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSavingProfile(true); setError(""); setMessage("");
    try {
      const updated = await saveParentProfile({ name: profile.name, phone: profile.phone, address: profile.address, profession: profile.profession });
      setProfile(updated);
      dispatch(authUserUpdated({ name: updated.name, email: updated.email }));
      setMessage("Votre profil a été enregistré.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer le profil."); }
    finally { setSavingProfile(false); }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingPassword(true); setError(""); setMessage("");
    try {
      await changeParentPassword(password);
      setPassword({ current_password: "", password: "", password_confirmation: "" });
      setMessage("Votre mot de passe a été modifié. Les autres sessions ont été déconnectées.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier le mot de passe."); }
    finally { setSavingPassword(false); }
  }

  if (status === "unknown" || status === "loading") return <main className="mx-auto max-w-4xl animate-pulse p-6"><div className="h-80 rounded-3xl bg-white" /></main>;
  if (kind !== "parent") return <main className="mx-auto max-w-3xl p-6"><div className="rounded-2xl bg-amber-50 p-5 text-amber-900">Cette configuration est réservée au compte parent.</div></main>;

  return <main className="min-h-dvh bg-[#f3f6fb] px-5 py-8 sm:px-8 sm:py-12"><div className="mx-auto max-w-4xl space-y-6">
    <div><Link href="/dashboard/settings" className="text-sm font-medium text-blue-800 hover:underline">← Mes préférences</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Compte parent</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Profil et sécurité</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Mettez à jour vos coordonnées et sécurisez l’accès à votre compte.</p></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}{message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
    {loading || !profile ? <div className="h-80 animate-pulse rounded-3xl bg-white" /> : <form onSubmit={updateProfile} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div><h2 className="text-lg font-semibold text-slate-900">Mes coordonnées</h2><p className="mt-1 text-sm text-slate-500">Votre adresse e-mail sert à la connexion. Pour la modifier, contactez l’établissement.</p></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>Nom complet<input className={fieldClass} value={profile.name ?? ""} onChange={(event) => setProfile({ ...profile, name: event.target.value })} maxLength={255} required /></label>
        <label className={labelClass}>Adresse e-mail<input className={`${fieldClass} bg-slate-50 text-slate-500`} value={profile.email ?? ""} readOnly /></label>
        <label className={labelClass}>Téléphone<input className={fieldClass} value={profile.phone ?? ""} onChange={(event) => setProfile({ ...profile, phone: event.target.value || null })} maxLength={30} /></label>
        <label className={labelClass}>Profession<input className={fieldClass} value={profile.profession ?? ""} onChange={(event) => setProfile({ ...profile, profession: event.target.value || null })} maxLength={120} /></label>
        <label className={`${labelClass} sm:col-span-2`}>Adresse<input className={fieldClass} value={profile.address ?? ""} onChange={(event) => setProfile({ ...profile, address: event.target.value || null })} maxLength={500} /></label>
      </div>
      <div className="flex justify-end"><button type="submit" disabled={savingProfile} className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50">{savingProfile ? "Enregistrement…" : "Enregistrer le profil"}</button></div>
    </form>}

    <form onSubmit={updatePassword} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div><h2 className="text-lg font-semibold text-slate-900">Mot de passe</h2><p className="mt-1 text-sm text-slate-500">Utilisez au moins 10 caractères avec des lettres et des chiffres. Les autres sessions seront fermées.</p></div>
      <div className="grid gap-5 sm:grid-cols-3">
        <label className={labelClass}>Mot de passe actuel<input className={fieldClass} type="password" autoComplete="current-password" value={password.current_password} onChange={(event) => setPassword({ ...password, current_password: event.target.value })} required /></label>
        <label className={labelClass}>Nouveau mot de passe<input className={fieldClass} type="password" autoComplete="new-password" minLength={10} value={password.password} onChange={(event) => setPassword({ ...password, password: event.target.value })} required /></label>
        <label className={labelClass}>Confirmer le mot de passe<input className={fieldClass} type="password" autoComplete="new-password" minLength={10} value={password.password_confirmation} onChange={(event) => setPassword({ ...password, password_confirmation: event.target.value })} required /></label>
      </div>
      <div className="flex justify-end"><button type="submit" disabled={savingPassword} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50">{savingPassword ? "Modification…" : "Modifier le mot de passe"}</button></div>
    </form>
  </div></main>;
}
