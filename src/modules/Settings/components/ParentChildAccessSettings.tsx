"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { getParentChildAccess, updateParentChildAccess, type ParentChildAccessLink } from "../settings.service";

const permissions = [
  ["grades", "Notes"],
  ["bulletins", "Bulletins"],
  ["attendance", "Présences"],
  ["timetable", "Emploi du temps"],
  ["finance", "Frais et paiements"],
  ["homework", "Devoirs"],
  ["documents", "Documents"],
] as const;

export function ParentChildAccessSettings() {
  const { kind, status } = useAuth();
  const { can } = usePermission();
  const school = useAppSelector((state) => state.tenant.active);
  const canManageParents = can("parents.manage");
  const [links, setLinks] = useState<ParentChildAccessLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");

  useEffect(() => {
    if (kind !== "staff" || !school || !canManageParents) return;
    getParentChildAccess(school.id)
      .then((data) => setLinks(data.map((link) => ({ ...link, permissions: Object.fromEntries(permissions.map(([key]) => [key, Boolean(link.permissions?.[key])])) }))))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger les liens parent-enfant."))
      .finally(() => setLoading(false));
  }, [canManageParents, kind, school]);

  function toggle(linkId: string, permission: string, enabled: boolean) {
    setLinks((current) => current.map((link) => link.id === linkId ? { ...link, permissions: { ...link.permissions, [permission]: enabled } } : link));
    setSavedId("");
  }

  async function save(link: ParentChildAccessLink) {
    if (!school) return;
    setSavingId(link.id); setError(""); setSavedId("");
    try { await updateParentChildAccess(school.id, link.id, link.permissions); setSavedId(link.id); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer les accès."); }
    finally { setSavingId(""); }
  }

  if (status === "unknown" || status === "loading") return <main className="mx-auto max-w-5xl animate-pulse p-6"><div className="h-80 rounded-3xl bg-white" /></main>;
  if (kind !== "staff" || !canManageParents) return <main className="mx-auto max-w-3xl p-6"><div className="rounded-2xl bg-amber-50 p-5 text-amber-900">La gestion des accès parent-enfant est réservée au personnel autorisé.</div></main>;
  if (!school) return <main className="p-6">Aucun établissement actif n’est sélectionné.</main>;

  return <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12"><div className="mx-auto max-w-5xl space-y-6">
    <div><Link href="/dashboard/settings" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Configuration</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">{school.name}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Accès parent-enfant</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">Définissez séparément les informations consultables par chaque responsable pour chaque enfant. Ces autorisations sont isolées par établissement et leur historique est conservé.</p></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {loading ? <div className="h-80 animate-pulse rounded-3xl bg-white" /> : links.length === 0 ? <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Aucun lien parent-enfant actif n’a été trouvé dans cet établissement.</p> : <div className="space-y-4">{links.map((link) => <section key={link.id} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">{link.relationship_type}</p><h2 className="mt-1 text-lg font-semibold text-slate-950">{link.student_name}</h2><p className="mt-1 text-sm text-slate-600">{link.parent_name ?? "Responsable"}{link.parent_email ? ` · ${link.parent_email}` : ""}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${link.status === "active" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{link.status === "active" ? "Actif" : link.status}</span></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{permissions.map(([key, label]) => <label key={key} className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-800"><input type="checkbox" checked={Boolean(link.permissions[key])} disabled={link.status !== "active"} onChange={(event) => toggle(link.id, key, event.target.checked)} />{label}</label>)}</div>
      <div className="mt-5 flex items-center justify-end gap-3">{savedId === link.id && <span role="status" className="text-sm text-emerald-700">Accès enregistrés.</span>}<button type="button" disabled={savingId === link.id || link.status !== "active"} onClick={() => void save(link)} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50">{savingId === link.id ? "Enregistrement…" : "Enregistrer les accès"}</button></div>
    </section>)}</div>}
  </div></main>;
}
