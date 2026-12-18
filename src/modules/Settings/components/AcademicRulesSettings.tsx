"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/src/core/Auth/use-auth";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { getAcademicPeriods, getAcademicYearRules, getAcademicYears, saveAcademicYearRules, type AcademicPeriodOption, type AcademicYearOption, type AcademicYearRules } from "../settings.service";

type RulesForm = {
  grading: Record<string, unknown>;
  rounding: Record<string, unknown>;
  promotion: Record<string, unknown>;
};

const fieldClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100";
const labelClass = "block text-sm font-medium text-slate-700";

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function scalar(record: Record<string, unknown>, key: string, fallback: string | number): string | number {
  const value = record[key];
  return typeof value === "string" || typeof value === "number" ? value : fallback;
}

function makeForm(rules: AcademicYearRules): RulesForm {
  const grading = object(rules.grading_rules);
  return {
    grading: {
      ...grading,
      maximum_score: scalar(grading, "maximum_score", 20),
      reference_scale: scalar(grading, "reference_scale", 20),
      method: scalar(grading, "method", "weighted_average"),
      pass_average: scalar(grading, "pass_average", 10),
      missing_subject_policy: scalar(grading, "missing_subject_policy", "exclude"),
      missing_period_policy: scalar(grading, "missing_period_policy", "exclude"),
      annual_period_weights: object(grading.annual_period_weights),
    },
    rounding: { mode: "half_up", decimal_places: 2, ...object(rules.rounding_rules) },
    promotion: { pass_average: 10, repeat_below: 8, ...object(rules.promotion_rules) },
  };
}

export function AcademicRulesSettings() {
  const { kind, status } = useAuth();
  const { can } = usePermission();
  const canUpdateAcademicYear = can("academics.years.update");
  const school = useAppSelector((state) => state.tenant.active);
  const [years, setYears] = useState<AcademicYearOption[]>([]);
  const [yearId, setYearId] = useState("");
  const [loadedYearId, setLoadedYearId] = useState("");
  const [periods, setPeriods] = useState<AcademicPeriodOption[]>([]);
  const [form, setForm] = useState<RulesForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (kind !== "staff" || !school || !canUpdateAcademicYear) return;
    getAcademicYears(school.id).then((items) => {
      setYears(items);
      const preferred = items.find((item) => item.status === "active") ?? items[0];
      if (preferred) setYearId(preferred.id);
      else setLoading(false);
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Impossible de charger les années scolaires.")).finally(() => setLoading(false));
  }, [canUpdateAcademicYear, kind, school]);

  useEffect(() => {
    if (!school || !yearId) return;
    let active = true;
    Promise.all([getAcademicYearRules(school.id, yearId), getAcademicPeriods(school.id, yearId)])
      .then(([rules, items]) => {
        if (!active) return;
        setPeriods(items);
        setForm(makeForm(rules));
        setLoadedYearId(yearId);
        setError("");
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger les règles de l’année."); });
    return () => { active = false; };
  }, [school, yearId, years]);

  function updateRecord(group: keyof RulesForm, key: string, value: unknown) {
    setForm((current) => current ? { ...current, [group]: { ...current[group], [key]: value } } : current);
    setSaved(false);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!school || !yearId || !form || selectedYear?.status === "closed") return;
    setSaving(true); setError(""); setSaved(false);
    try {
      const result = await saveAcademicYearRules(school.id, yearId, {
        grading_rules: form.grading,
        rounding_rules: form.rounding,
        promotion_rules: form.promotion,
      });
      setForm(makeForm(result));
      setSaved(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer ces règles."); }
    finally { setSaving(false); }
  }

  if (status === "unknown" || status === "loading") return <main className="mx-auto max-w-4xl animate-pulse p-6"><div className="h-80 rounded-3xl bg-white" /></main>;
  if (kind !== "staff" || !canUpdateAcademicYear) return <main className="mx-auto max-w-3xl p-6"><div className="rounded-2xl bg-amber-50 p-5 text-amber-900">Vous n’avez pas le droit de configurer les règles scolaires.</div></main>;
  if (!school) return <main className="p-6">Aucun établissement actif n’est sélectionné.</main>;

  const selectedYear = years.find((year) => year.id === yearId) ?? null;
  const rulesLoading = Boolean(yearId) && loadedYearId !== yearId;
  const hasCurrentRules = loadedYearId === yearId && form !== null;

  return <main className="min-h-dvh bg-[var(--background)] px-5 py-8 sm:px-8 sm:py-12"><div className="mx-auto max-w-5xl space-y-6">
    <div><Link href="/dashboard/settings" className="inline-flex items-center gap-1 text-sm font-medium text-blue-800 hover:underline"><ArrowLeft aria-hidden="true" className="size-4" /> Configuration</Link><p className="mt-6 text-xs font-semibold uppercase tracking-[0.15em] text-blue-700">{school.name}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Règles de l’année scolaire</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">Définissez les seuils de réussite, les coefficients des périodes, les arrondis et les conditions de passage propres à chaque année.</p></div>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}{saved && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">Les règles de cette année sont enregistrées.</p>}
    {!years.length && !loading && !error ? <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Créez d’abord une année scolaire pour définir ses règles.</p> : <>
      <label className={labelClass}>Année scolaire<select className={`${fieldClass} max-w-md`} value={yearId} onChange={(event) => setYearId(event.target.value)}>{years.map((year) => <option key={year.id} value={year.id}>{year.name}{year.status === "closed" ? " — clôturée" : year.status === "active" ? " — active" : " — planifiée"}</option>)}</select></label>
      {selectedYear?.status === "closed" && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Cette année est clôturée ; ses règles sont consultables mais verrouillées.</p>}
      {loading || (rulesLoading && !error) ? <div className="h-80 animate-pulse rounded-3xl bg-white" /> : hasCurrentRules && form ? <form onSubmit={save} className="space-y-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><h2 className="text-lg font-semibold text-slate-900">Notation et moyenne générale</h2><div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>Barème maximal<input className={fieldClass} type="number" min="0.01" step="0.01" value={String(form.grading.maximum_score)} onChange={(event) => updateRecord("grading", "maximum_score", event.target.value)} /></label>
          <label className={labelClass}>Échelle de référence<input className={fieldClass} type="number" min="0.01" step="0.01" value={String(form.grading.reference_scale)} onChange={(event) => updateRecord("grading", "reference_scale", event.target.value)} /></label>
          <label className={labelClass}>Méthode<select className={fieldClass} value={String(form.grading.method)} onChange={(event) => updateRecord("grading", "method", event.target.value)}><option value="simple_average">Moyenne simple</option><option value="weighted_average">Moyenne pondérée</option><option value="evaluation_coefficients">Coefficients d’évaluation</option><option value="grouped">Groupes d’évaluation</option></select></label>
          <label className={labelClass}>Seuil de réussite<input className={fieldClass} type="number" min="0" step="0.01" value={String(form.grading.pass_average)} onChange={(event) => updateRecord("grading", "pass_average", event.target.value)} /></label>
          <label className={labelClass}>Matières non notées<select className={fieldClass} value={String(form.grading.missing_subject_policy)} onChange={(event) => updateRecord("grading", "missing_subject_policy", event.target.value)}><option value="exclude">Exclure</option><option value="require_all">Exiger toutes les notes</option><option value="zero">Compter zéro</option></select></label>
          <label className={labelClass}>Périodes manquantes<select className={fieldClass} value={String(form.grading.missing_period_policy)} onChange={(event) => updateRecord("grading", "missing_period_policy", event.target.value)}><option value="exclude">Exclure de la moyenne annuelle</option><option value="require_all">Exiger toutes les périodes</option></select></label>
        </div></section>
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><h2 className="text-lg font-semibold text-slate-900">Poids des périodes annuelles</h2><p className="mt-1 text-sm text-slate-500">Ces poids déterminent la moyenne annuelle à partir des moyennes de période.</p>{periods.length ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{periods.map((period) => {
          const weights = object(form.grading.annual_period_weights);
          const value = weights[period.id] ?? period.annual_weight ?? "";
          return <label key={period.id} className={labelClass}>{period.name}<input className={fieldClass} type="number" min="0.01" step="0.01" placeholder="Poids non défini" value={String(value)} onChange={(event) => updateRecord("grading", "annual_period_weights", { ...weights, [period.id]: event.target.value })} /></label>;
        })}</div> : <p className="mt-4 text-sm text-slate-500">Aucune période n’est définie pour cette année.</p>}</section>
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"><h2 className="text-lg font-semibold text-slate-900">Arrondis et passage</h2><div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelClass}>Règle d’arrondi<select className={fieldClass} value={String(form.rounding.mode)} onChange={(event) => updateRecord("rounding", "mode", event.target.value)}><option value="half_up">Demi vers le haut</option><option value="half_down">Demi vers le bas</option><option value="up">Toujours vers le haut</option><option value="down">Toujours vers le bas</option></select></label>
          <label className={labelClass}>Décimales<input className={fieldClass} type="number" min="0" max="4" step="1" value={String(form.rounding.decimal_places)} onChange={(event) => updateRecord("rounding", "decimal_places", event.target.value)} /></label>
          <label className={labelClass}>Moyenne minimale pour passer<input className={fieldClass} type="number" min="0" step="0.01" value={String(scalar(form.promotion, "pass_average", 10))} onChange={(event) => updateRecord("promotion", "pass_average", event.target.value)} /></label>
          <label className={labelClass}>En dessous : redoublement<input className={fieldClass} type="number" min="0" step="0.01" value={String(scalar(form.promotion, "repeat_below", 8))} onChange={(event) => updateRecord("promotion", "repeat_below", event.target.value)} /></label>
        </div></section>
        <div className="flex justify-end"><button type="submit" disabled={saving || selectedYear?.status === "closed"} className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50">{saving ? "Enregistrement…" : "Enregistrer les règles de l’année"}</button></div>
      </form> : null}
    </>}
  </div></main>;
}
