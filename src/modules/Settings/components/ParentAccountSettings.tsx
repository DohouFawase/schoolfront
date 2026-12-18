"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { authUserUpdated } from "@/src/store/slices/auth.slice";
import { changeParentPassword, getParentProfile, getStaffAccountProfile, getStudentAccountProfile, saveOwnUserProfile, saveParentProfile, saveStaffAccountProfile, saveStudentAccountProfile } from "../settings.service";
import { apiRequest } from "@/src/core/API/interceptors";
import { portalApi } from "@/src/core/API/school-api";
import type { ParentAccountProfile } from "../settings.types";

const fieldClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100";
const labelClass = "block text-sm font-medium text-slate-700";
type EditableProfile = ParentAccountProfile & { first_name?: string; last_name?: string; birth_place?: string | null };

export function ParentAccountSettings() {
  const { kind, status } = useAuth();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const school = useAppSelector((state) => state.tenant.active);
  const [profile, setProfile] = useState<EditableProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState({ current_password: "", password: "", password_confirmation: "" });

  useEffect(() => {
    if (status === "unknown" || status === "loading" || !kind) return;
    setLoading(true);
    setError("");
    if (kind === "staff") {
      if (school?.id) {
        getStaffAccountProfile(school.id)
          .then((result) => setProfile({ id: String(user?.id ?? "me"), ...result, profession: null }))
          .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger votre profil."))
          .finally(() => setLoading(false));
      } else {
        setProfile(user ? { id: String(user.id), name: user.name, email: user.email, phone: null, address: null, profession: null } : null);
        setLoading(false);
      }
      return;
    }
    if (kind === "parent") {
      getParentProfile().then(setProfile).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger votre profil.")).finally(() => setLoading(false));
      return;
    }
    getStudentAccountProfile().then((student) => setProfile({
      id: student.id,
      name: `${student.first_name} ${student.last_name}`.trim(),
      first_name: student.first_name,
      last_name: student.last_name,
      email: student.email,
      phone: null,
      address: student.address,
      birth_place: student.birth_place,
      profession: null,
    })).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger votre profil.")).finally(() => setLoading(false));
  }, [kind, status, user, school]);

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSavingProfile(true); setError(""); setMessage("");
    try {
      if (kind === "parent") {
        const updated = await saveParentProfile({ name: profile.name, phone: profile.phone, address: profile.address, profession: profile.profession ?? null });
        setProfile(updated);
        dispatch(authUserUpdated({ name: updated.name, email: updated.email }));
      } else if (kind === "student") {
        const updated = await saveStudentAccountProfile({ first_name: profile.first_name ?? "", last_name: profile.last_name ?? "", address: profile.address ?? null, birth_place: profile.birth_place ?? null });
        const name = `${updated.first_name} ${updated.last_name}`.trim();
        setProfile({ ...profile, ...updated, name });
        dispatch(authUserUpdated({ name, email: updated.email }));
      } else if (kind === "staff") {
        const updated = school?.id
          ? await saveStaffAccountProfile(school.id, { name: profile.name, email: profile.email, phone: profile.phone, address: profile.address })
          : await saveOwnUserProfile(profile.name);
        setProfile({ ...profile, ...updated });
        dispatch(authUserUpdated(updated));
      }
      setMessage("Votre profil a été enregistré.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer le profil."); }
    finally { setSavingProfile(false); }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingPassword(true); setError(""); setMessage("");
    try {
      if (kind === "parent") await changeParentPassword(password);
      else if (kind === "student") await portalApi.put("student", "password", password);
      else await apiRequest("password", { method: "PUT", body: password });
      setPassword({ current_password: "", password: "", password_confirmation: "" });
      setMessage("Votre mot de passe a été modifié. Les autres sessions ont été déconnectées.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier le mot de passe."); }
    finally { setSavingPassword(false); }
  }

  if (status === "unknown" || status === "loading") return <main className="mx-auto max-w-4xl animate-pulse p-6"><div className="h-80 rounded-3xl bg-white" /></main>;
  return <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12"><div className="mx-auto max-w-4xl space-y-6">
    <div><Link href="/dashboard/settings" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Réglages</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">Mon compte</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Profil et sécurité</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Consultez et mettez à jour les informations de votre propre compte.</p></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}{message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</p>}
    {loading || !profile ? <div className="h-80 animate-pulse rounded-3xl bg-white" /> : <form onSubmit={updateProfile} className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div><h2 className="text-lg font-semibold text-slate-900">Mes coordonnées</h2><p className="mt-1 text-sm text-slate-500">Votre adresse e-mail sert à la connexion. Pour la modifier, contactez l’établissement.</p></div>
      <div className="grid gap-5 sm:grid-cols-2">
        {kind === "student" ? <>
          <label className={labelClass}>Prénom<input className={fieldClass} value={profile.first_name ?? ""} onChange={(event) => setProfile({ ...profile, first_name: event.target.value, name: `${event.target.value} ${profile.last_name ?? ""}`.trim() })} maxLength={100} required /></label>
          <label className={labelClass}>Nom<input className={fieldClass} value={profile.last_name ?? ""} onChange={(event) => setProfile({ ...profile, last_name: event.target.value, name: `${profile.first_name ?? ""} ${event.target.value}`.trim() })} maxLength={100} required /></label>
        </> : <label className={labelClass}>Nom complet<input className={fieldClass} value={profile.name ?? ""} onChange={(event) => setProfile({ ...profile, name: event.target.value })} maxLength={255} required /></label>}
        <label className={labelClass}>Adresse e-mail<input className={`${fieldClass} bg-slate-50 text-slate-500`} value={profile.email ?? ""} readOnly /></label>
        {(kind === "parent" || kind === "staff") && <label className={labelClass}>Téléphone<input className={fieldClass} value={profile.phone ?? ""} onChange={(event) => setProfile({ ...profile, phone: event.target.value || null })} maxLength={50} /></label>}
        {kind === "parent" && <label className={labelClass}>Profession<input className={fieldClass} value={profile.profession ?? ""} onChange={(event) => setProfile({ ...profile, profession: event.target.value || null })} maxLength={120} /></label>}
        <label className={`${labelClass} ${kind === "student" ? "" : "sm:col-span-2"}`}>Adresse<input className={fieldClass} value={profile.address ?? ""} onChange={(event) => setProfile({ ...profile, address: event.target.value || null })} maxLength={500} /></label>
        {kind === "student" && <label className={labelClass}>Lieu de naissance<input className={fieldClass} value={profile.birth_place ?? ""} onChange={(event) => setProfile({ ...profile, birth_place: event.target.value || null })} maxLength={255} /></label>}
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
