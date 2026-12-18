"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import { schoolApi } from "@/src/core/API/school-api";
import { financeDisplayLabels } from "../Utils/display-labels";
import { cancelFinancePayment, closeCashSession, downloadFinanceReceipt, downloadFinancialReport, getCashSession, getEnrollmentFinanceBalance, recordFinancePayment } from "../Services/finance.service";
import { useFinanceDashboard } from "../Queries/useFinanceDashboard";
import type { FinanceAllocation, FinancePaymentInput } from "../Types/finance.types";

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500";
const labelClass = "grid gap-1.5 text-sm font-medium text-slate-700";

function money(amount: number, currency = "XOF") {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency ?? "XOF", maximumFractionDigits: 0 }).format(amount);
}

function financeLabel(value: string) {
  return financeDisplayLabels[value.toLowerCase()] ?? value;
}

function dateLabel(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(date);
}

function monthLabel(value: string) {
  const date = new Date(`${value}-01T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(date);
}

function studentLabel(enrollment: { enrollment_number: string; student?: { first_name?: string; last_name?: string } | null; school_class?: string | null }) {
  const name = [enrollment.student?.first_name, enrollment.student?.last_name].filter(Boolean).join(" ");
  return `${name || enrollment.enrollment_number}${enrollment.school_class ? ` · ${enrollment.school_class}` : ""}`;
}

function rows(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
  }
  if (value && typeof value === "object" && Array.isArray((value as Record<string, unknown>).data)) {
    return (value as { data: unknown[] }).data.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
  }
  return [];
}

export function FinanceDashboard() {
  const { can, canAny } = usePermission();
  const tenant = useAppSelector((state) => state.tenant.active);
  const client = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [paymentYearSelection, setPaymentYearSelection] = useState("active");
  const [paymentClassId, setPaymentClassId] = useState("");
  const { payments, fees, enrollments, report, overview } = useFinanceDashboard(tenant?.id, from, to);
  const academicYears = useQuery({
    queryKey: ["finance", tenant?.id, "academic-years"],
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, "academic-years")),
    enabled: Boolean(tenant?.id && can("academics.years.view")),
  });
  const activeAcademicYear = academicYears.data?.find((year) => year.status === "active") ?? academicYears.data?.[0];
  const selectedPaymentYearId = paymentYearSelection === "active"
    ? String(activeAcademicYear?.id ?? "")
    : paymentYearSelection === "all" ? "" : paymentYearSelection;
  const classes = useQuery({
    queryKey: ["finance", tenant?.id, "classes", selectedPaymentYearId],
    queryFn: async () => rows(await schoolApi.get<unknown>(tenant!.id, "classes", { academic_year_id: selectedPaymentYearId })),
    enabled: Boolean(tenant?.id && selectedPaymentYearId && can("classes.view")),
  });
  const cashSession = useQuery({ queryKey: ["finance", tenant?.id, "cash-session"], queryFn: () => getCashSession(tenant!.id), enabled: Boolean(tenant?.id && can("finance.payments.view")) });
  const [cashCounts, setCashCounts] = useState<Record<string, number>>({});
  const closeCash = useMutation({ mutationFn: () => closeCashSession(tenant!.id, cashCounts), onSuccess: async () => { await cashSession.refetch(); await client.invalidateQueries({ queryKey: ["finance", tenant?.id] }); }, onError: (error) => setActionError(error instanceof Error ? error.message : "La caisse n’a pas pu être clôturée.") });
  const [allocations, setAllocations] = useState<FinanceAllocation[]>([{ enrollment_id: "", fee_id: "", amount: 0 }]);
  const balances = useQueries({ queries: allocations.map((allocation) => ({
    queryKey: ["finance", tenant?.id, "balance", allocation.enrollment_id],
    queryFn: () => getEnrollmentFinanceBalance(tenant!.id, allocation.enrollment_id),
    enabled: Boolean(tenant?.id && allocation.enrollment_id),
  })) });
  const [method, setMethod] = useState<FinancePaymentInput["method"]>("cash");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [formError, setFormError] = useState("");
  const [cancelId, setCancelId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [actionError, setActionError] = useState("");
  const mayRecord = can("finance.payments.record");
  const mayCancel = can("finance.payments.cancel");
  const mayReceipt = can("finance.payments.receipts.generate");
  const canSeeFinance = canAny(["finance.fees.view", "finance.payments.view", "finance.reports.view"]);

  const record = useMutation({
    mutationFn: () => recordFinancePayment(tenant!.id, { method, allocations, paid_at: paidAt }),
    onSuccess: async () => {
      setFormError("");
      setAllocations([{ enrollment_id: "", fee_id: "", amount: 0 }]);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["finance", tenant?.id] }),
        client.invalidateQueries({ queryKey: ["workspace", tenant?.id, "payments"] }),
      ]);
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : "Le paiement n’a pas pu être enregistré."),
  });
  const cancel = useMutation({
    mutationFn: () => cancelFinancePayment(tenant!.id, cancelId, cancelReason),
    onSuccess: async () => {
      setCancelId(""); setCancelReason(""); setActionError("");
      await client.invalidateQueries({ queryKey: ["finance", tenant?.id] });
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Le paiement n’a pas pu être annulé."),
  });

  const activeFees = useMemo(() => (fees.data ?? []).filter((fee) => fee.is_active), [fees.data]);
  const availableEnrollments = useMemo(() => (enrollments.data ?? []).filter((enrollment) =>
    (!selectedPaymentYearId || enrollment.academic_year_id === selectedPaymentYearId)
    && (!paymentClassId || enrollment.school_class_id === paymentClassId),
  ), [enrollments.data, paymentClassId, selectedPaymentYearId]);
  const totalCollection = report.data?.received_amount ?? 0;
  const loading = report.isPending || payments.isPending || fees.isPending || overview.isPending;

  function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    if (!allocations.length || allocations.some((item) => !item.enrollment_id || !item.fee_id || !Number.isInteger(item.amount) || item.amount < 1)) {
      setFormError("Sélectionnez une inscription et un frais, puis saisissez un montant positif pour chaque ligne.");
      return;
    }
    if (allocations.some((item, index) => {
      const outstanding = balances[index]?.data?.fees.find((fee) => fee.fee_id === item.fee_id)?.balance;
      return outstanding === undefined || item.amount > outstanding;
    })) {
      setFormError("Vérifiez le solde disponible pour chaque frais avant de valider le paiement.");
      return;
    }
    record.mutate();
  }

  async function downloadReceipt(paymentId: string, reference: string) {
    setActionError("");
    try {
      const file = await downloadFinanceReceipt(tenant!.id, paymentId);
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `recu-${reference}.pdf`; anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Le reçu n’a pas pu être téléchargé.");
    }
  }

  async function downloadReport(format: "pdf" | "xlsx") {
    setActionError("");
    try {
      const file = await downloadFinancialReport(tenant!.id, format);
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url; anchor.download = `rapport-financier.${format}`; anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Le rapport n’a pas pu être téléchargé.");
    }
  }

  if (!canSeeFinance) return <main className="p-8 text-sm text-slate-600">Vous n’avez pas accès à l’espace financier.</main>;

  return (
    <main className="mx-auto max-w-7xl space-y-7 px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">{tenant?.name ?? "Établissement"}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">Espace comptable</h1>
          <p className="mt-2 text-sm text-slate-600">Suivez les encaissements, les frais et les reçus de l’établissement.</p>
        </div>
        <nav className="flex flex-wrap gap-2">
          {can("finance.ledger.view") && <Link href="/dashboard/accounting/ledger" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">Grand livre SYSCOHADA</Link>}
          {can("finance.fees.view") && <Link href="/dashboard/fees" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">Gérer les frais</Link>}
          {can("finance.fees.manage") && <Link href="/dashboard/fee-categories" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">Catégories de frais</Link>}
          {can("finance.payments.view") && <a href="#payments" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">Historique des paiements</a>}
        </nav>
      </header>

      {actionError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{actionError}</p>}
      {(report.isError || overview.isError) && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Une partie des indicateurs financiers est indisponible pour le moment.</p>}

      <section aria-label="Synthèse financière" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Total attendu", money(overview.data?.expected_total ?? 0, overview.data?.currency)],
          ["Encaissé sur la période", money(totalCollection, report.data?.currency)],
          ["Reste à percevoir", money(overview.data?.unpaid_total ?? 0, overview.data?.currency)],
          ["Paiements validés", String(report.data?.validated_payment_count ?? 0)],
          ["Paiements annulés", String(report.data?.cancelled_payment_count ?? 0)],
        ].map(([title, value]) => <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{title}</p><p className="mt-3 text-2xl font-semibold text-slate-950">{loading ? "…" : value}</p></article>)}
      </section>

      {can("finance.reports.view") && <section id="reports" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4"><h2 className="text-lg font-semibold text-slate-900">Encaissements par mode de paiement</h2><div className="flex flex-wrap items-end gap-3">{can("reports.export") && <><button type="button" onClick={() => void downloadReport("pdf")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Exporter en PDF</button><button type="button" onClick={() => void downloadReport("xlsx")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Exporter en Excel</button></>}<div className="grid gap-3 sm:grid-cols-2"><label className={labelClass}>Du<input className={inputClass} type="date" value={from} onChange={(event) => { setFrom(event.target.value); if (to && event.target.value > to) setTo(""); }} /></label><label className={labelClass}>Au<input className={inputClass} type="date" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} /></label></div></div></div>
        {!report.data?.by_method.length ? <p className="mt-4 text-sm text-slate-500">Aucun encaissement enregistré sur la période.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Mode</th><th className="py-2 pr-4">Nombre de paiements</th><th className="py-2">Montant encaissé</th></tr></thead><tbody className="divide-y divide-slate-100">{report.data.by_method.map((item) => <tr key={item.method}><td className="py-3 pr-4">{financeLabel(item.method)}</td><td className="py-3 pr-4">{item.payment_count}</td><td className="py-3 font-medium">{money(item.amount, report.data?.currency)}</td></tr>)}</tbody></table></div>}
      </section>}

      {can("reports.finance.view") && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="text-lg font-semibold text-slate-900">Situation des frais par classe</h2>{!overview.data?.by_class.length ? <p className="mt-4 text-sm text-slate-500">Aucun frais ou aucune inscription à présenter.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Classe</th><th className="py-2 pr-4">Montant attendu</th><th className="py-2 pr-4">Montant encaissé</th><th className="py-2">Reste dû</th></tr></thead><tbody className="divide-y divide-slate-100">{overview.data.by_class.map((item, index) => <tr key={`${item.class_name}-${index}`}><td className="py-3 pr-4 font-medium text-slate-900">{item.class_name}</td><td className="py-3 pr-4">{money(item.expected, overview.data?.currency)}</td><td className="py-3 pr-4">{money(item.received, overview.data?.currency)}</td><td className="py-3 font-semibold">{money(item.unpaid, overview.data?.currency)}</td></tr>)}</tbody></table></div>}{Boolean(overview.data?.payments_by_month.length) && <div className="mt-7"><h3 className="font-semibold text-slate-900">Encaissements par mois</h3><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-slate-500"><tr><th className="py-2 pr-4">Mois</th><th className="py-2">Montant encaissé</th></tr></thead><tbody className="divide-y divide-slate-100">{overview.data?.payments_by_month.map((item) => <tr key={item.month}><td className="py-3 pr-4">{monthLabel(item.month)}</td><td className="py-3 font-medium">{money(item.amount, overview.data?.currency)}</td></tr>)}</tbody></table></div></div>}</section>}

      {can("finance.payments.view") && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div><h2 className="text-lg font-semibold">Clôture de caisse — {dateLabel(cashSession.data?.business_date)}</h2><p className="mt-1 text-sm text-slate-600">Solde théorique : {money(cashSession.data?.expected_amount ?? 0)} · Seuls les paiements en espèces confirmés sont comptés.</p></div>{cashSession.data?.status === "closed" ? <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Caisse clôturée. Compté : {money(cashSession.data.counted_amount ?? 0)} · Écart : {money(cashSession.data.difference ?? 0)}</p> : <><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(cashSession.data?.supported_denominations ?? [10000,5000,2000,1000,500,200,100,50,25,10,5,1]).map((d) => <label key={d} className={labelClass}>{d} F CFA<input className={inputClass} type="number" min="0" step="1" value={cashCounts[String(d)] ?? 0} onChange={(e) => setCashCounts((v) => ({ ...v, [d]: Number(e.target.value) }))} /></label>)}</div><p className="text-sm font-semibold">Total billetage : {money(Object.entries(cashCounts).reduce((n,[d,c]) => n + Number(d)*c, 0))}</p>{can("finance.payments.manage") && <button type="button" disabled={closeCash.isPending} onClick={() => { if (window.confirm("Clôturer et verrouiller la caisse du jour ?")) closeCash.mutate(); }} className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white">Clôturer la caisse</button>}</>}</section>}

      {mayRecord && <section className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Enregistrer un paiement</h2>
          <p className="mt-1 text-sm text-slate-500">Les paiements mobiles restent en attente de confirmation et ne réduisent pas le solde avant l’intégration du prestataire.</p>
        <form className="mt-5 space-y-4" onSubmit={submitPayment}>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr]"><label className={labelClass}>Mode de paiement<select className={inputClass} value={method} onChange={(event) => setMethod(event.target.value as typeof method)}><option value="cash">Espèces</option><option value="bank_transfer">Virement bancaire</option><option value="cheque">Chèque</option><option value="mobile_money">Paiement mobile</option><option value="other">Autre</option></select></label><label className={labelClass}>Date du paiement<input className={inputClass} type="date" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} /></label></div>
          <div className="grid gap-4 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:grid-cols-2">
            <label className={labelClass}>Année scolaire
              <select className={inputClass} value={paymentYearSelection} onChange={(event) => {
                setPaymentYearSelection(event.target.value);
                setPaymentClassId("");
                setAllocations([{ enrollment_id: "", fee_id: "", amount: 0 }]);
              }}>
                <option value="active">Année active{activeAcademicYear?.name ? ` · ${String(activeAcademicYear.name)}` : ""}</option>
                <option value="all">Toutes les années</option>
                {(academicYears.data ?? []).map((year) => <option key={String(year.id)} value={String(year.id)}>{String(year.name ?? "Année scolaire")}</option>)}
              </select>
            </label>
            <label className={labelClass}>Classe
              <select className={inputClass} value={paymentClassId} disabled={!selectedPaymentYearId || classes.isPending} onChange={(event) => {
                setPaymentClassId(event.target.value);
                setAllocations([{ enrollment_id: "", fee_id: "", amount: 0 }]);
              }}>
                <option value="">Toutes les classes</option>
                {(classes.data ?? []).map((schoolClass) => <option key={String(schoolClass.id)} value={String(schoolClass.id)}>{String(schoolClass.name ?? "Classe")}</option>)}
              </select>
            </label>
            <p className="text-xs text-slate-600 sm:col-span-2">{availableEnrollments.length} inscription(s) correspondent aux filtres. Le choix d’un élève affiche ses frais, le montant déjà payé et son solde restant.</p>
          </div>
          {allocations.map((allocation, index) => <div key={index} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1.4fr_1.4fr_1fr_auto]">
            <label className={labelClass}>Inscription<select className={inputClass} value={allocation.enrollment_id} onChange={(event) => setAllocations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, enrollment_id: event.target.value, fee_id: "" } : item))}><option value="">Choisir un élève…</option>{availableEnrollments.map((item) => <option key={item.id} value={item.id}>{studentLabel(item)} · {item.academic_year ?? "Année inconnue"} · {item.enrollment_number}</option>)}</select></label>
            <label className={labelClass}>Frais concerné<select className={inputClass} value={allocation.fee_id} onChange={(event) => setAllocations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, fee_id: event.target.value } : item))}><option value="">Choisir un frais…</option>{(balances[index]?.data?.fees ?? []).filter((fee) => fee.balance > 0 && activeFees.some((activeFee) => activeFee.id === fee.fee_id) && !allocations.some((other, otherIndex) => otherIndex !== index && other.enrollment_id === allocation.enrollment_id && other.fee_id === fee.fee_id)).map((fee) => <option key={fee.fee_id} value={fee.fee_id}>{fee.name} · reste à payer {money(fee.balance, fee.currency)}</option>)}</select>{allocation.enrollment_id && balances[index]?.isError && <span className="text-xs font-normal text-rose-700">Le solde de cette inscription est indisponible.</span>}</label>
            <label className={labelClass}>Montant versé<input className={inputClass} type="number" min="1" step="1" value={allocation.amount || ""} onChange={(event) => setAllocations((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: Number(event.target.value) } : item))} /></label>
            {allocations.length > 1 && <button type="button" onClick={() => setAllocations((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="self-end rounded-lg px-3 py-2.5 text-sm font-medium text-rose-700">Retirer</button>}
            {balances[index]?.data && <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm sm:col-span-4"><p className="font-semibold text-slate-900">Total dû : {money(balances[index].data.total_due, balances[index].data.currency)} · Déjà payé : {money(balances[index].data.total_paid, balances[index].data.currency)} · Solde : {money(balances[index].data.balance, balances[index].data.currency)}</p><ul className="mt-2 grid gap-1 text-xs text-slate-600 sm:grid-cols-2">{balances[index].data.fees.map((fee) => <li key={fee.fee_id}>{fee.name} : reste {money(fee.balance, fee.currency)}</li>)}</ul></div>}
          </div>)}
          <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={() => setAllocations((current) => [...current, { enrollment_id: "", fee_id: "", amount: 0 }])} className="text-sm font-semibold text-blue-800">+ Ajouter une ligne de frais</button><span className="text-sm font-semibold text-slate-700">Total : {money(allocations.reduce((total, item) => total + (item.amount || 0), 0))}</span></div>
          {formError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{formError}</p>}
          <div className="flex justify-end"><button disabled={record.isPending || fees.isPending || enrollments.isPending || balances.some((balance) => balance.isPending)} className="rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50">{record.isPending ? "Enregistrement…" : "Valider le paiement"}</button></div>
        </form>
      </section>}

      {can("finance.payments.view") && <section id="payments" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Historique des paiements</h2><p className="mt-1 text-sm text-slate-500">Les transactions les plus récentes de l’établissement.</p></div></div>
        {payments.isPending ? <p className="p-6 text-sm text-slate-500">Chargement des paiements…</p> : payments.isError ? <p className="p-6 text-sm text-rose-700">Impossible de charger l’historique.</p> : !payments.data?.length ? <p className="p-6 text-sm text-slate-500">Aucun paiement enregistré.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Référence</th><th className="px-4 py-3">Élèves et frais</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3">Montant</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{payments.data.map((payment) => <tr key={payment.id}><td className="px-4 py-3 font-medium text-slate-900">{payment.receipt_number || payment.reference}</td><td className="px-4 py-3">{payment.allocations?.length ? payment.allocations.map((allocation, index) => <div key={`${payment.id}-${index}`} className="mb-1 last:mb-0">{[allocation.enrollment?.student?.first_name, allocation.enrollment?.student?.last_name].filter(Boolean).join(" ") || allocation.enrollment?.enrollment_number || "Inscription"} · {allocation.fee?.name ?? "Frais"}</div>) : "—"}</td><td className="px-4 py-3">{dateLabel(payment.paid_at)}</td><td className="px-4 py-3">{financeLabel(payment.method)}</td><td className="px-4 py-3">{money(payment.amount, payment.currency)}</td><td className="px-4 py-3">{financeLabel(payment.status)}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-3">{mayReceipt && payment.status === "validated" && <button type="button" onClick={() => void downloadReceipt(payment.id, payment.reference)} className="font-medium text-blue-800">Télécharger le reçu</button>}{mayCancel && payment.status === "validated" && <button type="button" onClick={() => { setCancelId(payment.id); setActionError(""); }} className="font-medium text-rose-700">Annuler</button>}</div></td></tr>)}</tbody></table></div>}
      </section>}

      {cancelId && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><form onSubmit={(event) => { event.preventDefault(); if (cancelReason.trim().length >= 5) cancel.mutate(); }} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl"><h2 className="text-lg font-semibold text-slate-900">Annuler le paiement</h2><p className="text-sm text-slate-600">Cette action sera enregistrée dans l’historique du paiement.</p><label className={labelClass}>Motif obligatoire<textarea className={inputClass} rows={3} minLength={5} required value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} /></label>{actionError && <p role="alert" className="text-sm text-rose-700">{actionError}</p>}<div className="flex justify-end gap-3"><button type="button" onClick={() => setCancelId("")} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Retour</button><button disabled={cancel.isPending || cancelReason.trim().length < 5} className="rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{cancel.isPending ? "Annulation…" : "Confirmer l’annulation"}</button></div></form></div>}
    </main>
  );
}
