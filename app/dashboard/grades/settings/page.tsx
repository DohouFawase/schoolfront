"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { getGradeSettings, saveGradeSettings } from "@/src/modules/Grades/grade-settings.service";
import type { SchoolGradeSettings } from "@/src/modules/Grades/grade-settings.types";

const methodLabels: Record<SchoolGradeSettings["grading_rules"]["method"], string> = {
  simple_average: "Moyenne simple",
  weighted_average: "Moyenne pondérée",
  evaluation_coefficients: "Coefficients des évaluations",
  grouped: "Calcul par groupes d’évaluations",
};

const emptySettings: SchoolGradeSettings = {
  regime: "trimestrial",
  default_maximum_score: 20,
  evaluation_types: [{ key: "interrogation", label: "Interrogation", active: true }],
  evaluation_counts: {},
  grading_rules: { method: "weighted_average", reference_scale: 20, missing_subject_policy: "exclude", missing_period_policy: "exclude", pass_average: 10 },
  rounding_rules: { mode: "half_up", decimal_places: 2 },
  ranking_rules: { tie_method: "competition" },
};

function inputClass() {
  return "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100";
}

function labelClass() {
  return "block text-sm font-medium text-slate-700";
}

export default function GradeSettingsPage() {
  const school = useAppSelector((state) => state.tenant.active);
  const { can } = usePermission();
  const [settings, setSettings] = useState<SchoolGradeSettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!school) return;
    getGradeSettings(school.id)
      .then(setSettings)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger les règles."))
      .finally(() => setLoading(false));
  }, [school]);

  function update<K extends keyof SchoolGradeSettings>(key: K, value: SchoolGradeSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function updateCalculationGroups(groups: NonNullable<SchoolGradeSettings["grading_rules"]["groups"]>) {
    update("grading_rules", { ...settings.grading_rules, groups });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!school || !can("grades.settings.manage")) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      setSettings(await saveGradeSettings(school.id, settings));
      setSuccess("Les règles de notation ont été enregistrées.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer les règles.");
    } finally {
      setSaving(false);
    }
  }

  if (!can("grades.settings.manage")) {
    return <main className="mx-auto max-w-3xl p-6 sm:p-10"><section className="rounded-3xl border border-amber-200 bg-amber-50 p-7"><h1 className="text-xl font-semibold text-amber-950">Accès réservé à l’administration</h1><p className="mt-2 text-sm leading-6 text-amber-900">Votre compte ne peut pas modifier les règles de notation de l’établissement.</p><Link className="mt-5 inline-flex text-sm font-semibold text-blue-800 underline" href="/dashboard">Retour au tableau de bord</Link></section></main>;
  }

  if (!school) {
    return <main className="mx-auto max-w-3xl p-6 sm:p-10"><p className="rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">Aucun établissement actif n’est sélectionné.</p></main>;
  }

  return (
    <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Tableau de bord</Link>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{school.name}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Règles de notation</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">L’administration définit ici le cadre de calcul de l’établissement. Les enseignants saisissent les notes ; ces règles déterminent les moyennes et les classements.</p>
        </div>

        {error && <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">{error}</div>}
        {success && <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-800">{success}</div>}

        {loading ? <div className="h-96 animate-pulse rounded-3xl bg-white" /> : (
          <form onSubmit={submit} className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-semibold text-slate-900">Organisation et barème</h2>
              <p className="mt-1 text-sm text-slate-500">Définissez la période scolaire et l’échelle utilisée par défaut.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <label className={labelClass()}>Régime scolaire<select className={inputClass()} value={settings.regime} onChange={(event) => update("regime", event.target.value as SchoolGradeSettings["regime"])}><option value="trimestrial">Trimestriel</option><option value="semestrial">Semestriel</option></select></label>
                <label className={labelClass()}>Note maximale par défaut<input className={inputClass()} type="number" min="0.01" step="0.01" value={settings.default_maximum_score} onChange={(event) => update("default_maximum_score", event.target.value)} required /></label>
                <label className={labelClass()}>Échelle de calcul<input className={inputClass()} type="number" min="0.01" step="0.01" value={settings.grading_rules.reference_scale} onChange={(event) => update("grading_rules", { ...settings.grading_rules, reference_scale: event.target.value })} required /></label>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-semibold text-slate-900">Calcul des moyennes</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className={labelClass()}>Méthode<select className={inputClass()} value={settings.grading_rules.method} onChange={(event) => update("grading_rules", { ...settings.grading_rules, method: event.target.value as SchoolGradeSettings["grading_rules"]["method"] })}>{Object.entries(methodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <label className={labelClass()}>Moyenne minimale de réussite<input className={inputClass()} type="number" min="0" step="0.01" value={settings.grading_rules.pass_average ?? ""} onChange={(event) => update("grading_rules", { ...settings.grading_rules, pass_average: event.target.value })} /></label>
                <label className={labelClass()}>Matières sans note<select className={inputClass()} value={settings.grading_rules.missing_subject_policy} onChange={(event) => update("grading_rules", { ...settings.grading_rules, missing_subject_policy: event.target.value as SchoolGradeSettings["grading_rules"]["missing_subject_policy"] })}><option value="exclude">Exclure du calcul</option><option value="require_all">Calculer lorsque toutes les matières sont notées</option><option value="zero">Compter comme zéro</option></select></label>
                <label className={labelClass()}>Périodes sans moyenne<select className={inputClass()} value={settings.grading_rules.missing_period_policy} onChange={(event) => update("grading_rules", { ...settings.grading_rules, missing_period_policy: event.target.value as SchoolGradeSettings["grading_rules"]["missing_period_policy"] })}><option value="exclude">Exclure du calcul annuel</option><option value="require_all">Attendre toutes les périodes</option></select></label>
              </div>
              <div className="mt-5 rounded-2xl bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-900">Les coefficients définis sur les matières et les évaluations continuent à s’appliquer selon la méthode choisie.</div>
              {settings.grading_rules.method === "grouped" && (
                <div className="mt-6 rounded-2xl border border-slate-200 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold text-slate-900">Groupes d’évaluations</h3><p className="mt-1 text-sm text-slate-500">Saisissez les clés de types séparées par des virgules.</p></div><button type="button" onClick={() => updateCalculationGroups([...(settings.grading_rules.groups ?? []), { name: `Groupe ${(settings.grading_rules.groups?.length ?? 0) + 1}`, types: [], method: "simple_average", weight: 1 }])} className="rounded-xl border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-800">Ajouter un groupe</button></div>
                  <div className="mt-4 space-y-3">{(settings.grading_rules.groups ?? []).map((group, index) => <div key={index} className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <label className={labelClass()}>Nom<input className={inputClass()} value={group.name ?? ""} onChange={(event) => updateCalculationGroups((settings.grading_rules.groups ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} /></label>
                    <label className={labelClass()}>Types<input className={inputClass()} placeholder="interrogation, devoir" value={group.types.join(", ")} onChange={(event) => updateCalculationGroups((settings.grading_rules.groups ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, types: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) } : item))} /></label>
                    <label className={labelClass()}>Calcul interne<select className={inputClass()} value={group.method} onChange={(event) => updateCalculationGroups((settings.grading_rules.groups ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, method: event.target.value as typeof item.method } : item))}><option value="simple_average">Moyenne simple</option><option value="weighted_average">Moyenne pondérée</option></select></label>
                    <div className="flex items-end gap-2"><label className={`${labelClass()} flex-1`}>Poids<input className={inputClass()} type="number" min="0.01" step="0.01" value={group.weight} onChange={(event) => updateCalculationGroups((settings.grading_rules.groups ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, weight: event.target.value } : item))} /></label><button type="button" onClick={() => updateCalculationGroups((settings.grading_rules.groups ?? []).filter((_, itemIndex) => itemIndex !== index))} className="mb-0.5 rounded-lg px-2 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100">Retirer</button></div>
                  </div>)}</div>
                  <label className={`${labelClass()} mt-5 max-w-md`}>Groupe non noté<select className={inputClass()} value={settings.grading_rules.missing_group_policy ?? "exclude"} onChange={(event) => update("grading_rules", { ...settings.grading_rules, missing_group_policy: event.target.value as "exclude" | "require_all" })}><option value="exclude">Exclure du calcul</option><option value="require_all">Attendre tous les groupes</option></select></label>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-semibold text-slate-900">Types d’évaluation</h2><p className="mt-1 text-sm text-slate-500">Choisissez les évaluations proposées aux enseignants et les limites par matière.</p></div><button type="button" onClick={() => update("evaluation_types", [...settings.evaluation_types, { key: `evaluation_${settings.evaluation_types.length + 1}`, label: "Nouvelle évaluation", active: true }])} className="rounded-xl border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-800">Ajouter un type</button></div>
              <div className="mt-5 space-y-3">{settings.evaluation_types.map((type, index) => <div key={`${type.key}-${index}`} className="grid items-end gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_0.8fr_auto]">
                <label className={labelClass()}>Clé technique<input className={inputClass()} pattern="[a-z][a-z0-9_]{1,49}" value={type.key} onChange={(event) => update("evaluation_types", settings.evaluation_types.map((item, itemIndex) => itemIndex === index ? { ...item, key: event.target.value } : item))} required /></label>
                <label className={labelClass()}>Nom affiché<input className={inputClass()} value={type.label} onChange={(event) => update("evaluation_types", settings.evaluation_types.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} required /></label>
                <label className={labelClass()}>Nombre maximum<input className={inputClass()} type="number" min="0" max="50" step="1" placeholder="Sans limite" value={settings.evaluation_counts[type.key] ?? ""} onChange={(event) => { const counts = { ...settings.evaluation_counts }; if (event.target.value === "") delete counts[type.key]; else counts[type.key] = Number(event.target.value); update("evaluation_counts", counts); }} /></label>
                <div className="flex items-center gap-3 pb-3"><label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={type.active} onChange={(event) => update("evaluation_types", settings.evaluation_types.map((item, itemIndex) => itemIndex === index ? { ...item, active: event.target.checked } : item))} />Actif</label><button type="button" onClick={() => { update("evaluation_types", settings.evaluation_types.filter((_, itemIndex) => itemIndex !== index)); const counts = { ...settings.evaluation_counts }; delete counts[type.key]; update("evaluation_counts", counts); }} className="rounded-lg px-2 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100">Retirer</button></div>
              </div>)}</div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-lg font-semibold text-slate-900">Arrondis et classement</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-3">
                <label className={labelClass()}>Règle d’arrondi<select className={inputClass()} value={settings.rounding_rules.mode} onChange={(event) => update("rounding_rules", { ...settings.rounding_rules, mode: event.target.value as SchoolGradeSettings["rounding_rules"]["mode"] })}><option value="half_up">Au plus proche (demi vers le haut)</option><option value="half_down">Au plus proche (demi vers le bas)</option><option value="up">Toujours vers le haut</option><option value="down">Toujours vers le bas</option></select></label>
                <label className={labelClass()}>Décimales<input className={inputClass()} type="number" min="0" max="4" step="1" value={settings.rounding_rules.decimal_places} onChange={(event) => update("rounding_rules", { ...settings.rounding_rules, decimal_places: event.target.value })} /></label>
                <label className={labelClass()}>Gestion des ex æquo<select className={inputClass()} value={settings.ranking_rules.tie_method} onChange={(event) => update("ranking_rules", { tie_method: event.target.value as SchoolGradeSettings["ranking_rules"]["tie_method"] })}><option value="competition">Classement avec rangs sautés (1, 1, 3)</option><option value="dense">Classement dense (1, 1, 2)</option><option value="ordinal">Rang distinct par élève</option></select></label>
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link href="/dashboard" className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700">Annuler</Link>
              <button type="submit" disabled={saving} className="inline-flex items-center justify-center rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Enregistrement…" : "Enregistrer les règles"}</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
