"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermission } from "@/src/core/Permissions/use-permission";
import { useAppSelector } from "@/src/store/hooks";
import {
  closeAccountingPeriod,
  createAccountingAccount,
  createAccountingEntry,
  createAccountingJournal,
  createAccountingPeriod,
  discardAccountingDraft,
  getAccountingAccounts,
  getAccountingEntries,
  getAccountingJournals,
  getAccountingPeriods,
  getAccountingTrialBalance,
  postAccountingEntry,
  reverseAccountingEntry,
} from "../Services/finance.service";
import type {
  AccountingEntryInput,
  AccountingEntryLineInput,
} from "../Types/finance.types";
import Link from "next/link";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-500";
const labelClass = "grid gap-1.5 text-sm font-medium text-slate-700";
const emptyLine = (): AccountingEntryLineInput => ({
  accounting_account_id: "",
  description: "",
  debit: 0,
  credit: 0,
});
const money = (amount: string) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(
    Number(amount || 0),
  ) + " F CFA";

export function AccountingLedger() {
  const tenant = useAppSelector((state) => state.tenant.active);
  const { can } = usePermission();
  const client = useQueryClient();
  const [periodId, setPeriodId] = useState("");
  const [message, setMessage] = useState("");
  const [accountForm, setAccountForm] = useState({
    code: "",
    name: "",
    is_postable: true,
  });
  const [journalForm, setJournalForm] = useState({
    code: "",
    name: "",
    type: "general",
  });
  const [entryForm, setEntryForm] = useState({
    reference: "",
    entry_date: new Date().toISOString().slice(0, 10),
    description: "",
    source_reference: "",
    accounting_journal_id: "",
    lines: [emptyLine(), emptyLine()],
  });
  const periods = useQuery({
    queryKey: ["accounting", tenant?.id, "periods"],
    queryFn: () => getAccountingPeriods(tenant!.id),
    enabled: Boolean(tenant?.id),
  });
  const activePeriod =
    periodId ||
    periods.data?.find((item) => item.year === new Date().getFullYear())?.id ||
    periods.data?.[0]?.id ||
    "";
  const accounts = useQuery({
    queryKey: ["accounting", tenant?.id, "accounts"],
    queryFn: () => getAccountingAccounts(tenant!.id),
    enabled: Boolean(tenant?.id),
  });
  const journals = useQuery({
    queryKey: ["accounting", tenant?.id, "journals"],
    queryFn: () => getAccountingJournals(tenant!.id),
    enabled: Boolean(tenant?.id),
  });
  const entries = useQuery({
    queryKey: ["accounting", tenant?.id, "entries", activePeriod],
    queryFn: () => getAccountingEntries(tenant!.id, activePeriod),
    enabled: Boolean(tenant?.id && activePeriod),
  });
  const trialBalance = useQuery({
    queryKey: ["accounting", tenant?.id, "trial-balance", activePeriod],
    queryFn: () => getAccountingTrialBalance(tenant!.id, activePeriod),
    enabled: Boolean(tenant?.id && activePeriod),
  });
  const writableAccounts = useMemo(
    () =>
      (accounts.data ?? []).filter(
        (account) => account.is_active && account.is_postable,
      ),
    [accounts.data],
  );
  const canManage = can("finance.ledger.manage");
  const invalidate = async () =>
    client.invalidateQueries({ queryKey: ["accounting", tenant?.id] });
  const createAccount = useMutation({
    mutationFn: () =>
      createAccountingAccount(tenant!.id, {
        ...accountForm,
        class: Number(accountForm.code[0]),
      }),
    onSuccess: async () => {
      setAccountForm({ code: "", name: "", is_postable: true });
      setMessage("Compte ajouté au plan de l’établissement.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible d’ajouter le compte.",
      ),
  });
  const createJournal = useMutation({
    mutationFn: () => createAccountingJournal(tenant!.id, journalForm),
    onSuccess: async () => {
      setJournalForm({ code: "", name: "", type: "general" });
      setMessage("Journal ajouté.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible d’ajouter le journal.",
      ),
  });
  const saveEntry = useMutation({
    mutationFn: () => {
      const input: AccountingEntryInput = {
        ...entryForm,
        accounting_period_id: activePeriod,
      };
      return createAccountingEntry(tenant!.id, input);
    },
    onSuccess: async () => {
      setEntryForm((form) => ({
        ...form,
        reference: "",
        description: "",
        source_reference: "",
        lines: [emptyLine(), emptyLine()],
      }));
      setMessage("Brouillon comptable enregistré.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible d’enregistrer le brouillon.",
      ),
  });
  const postEntry = useMutation({
    mutationFn: (id: string) => postAccountingEntry(tenant!.id, id),
    onSuccess: async () => {
      setMessage("Écriture validée et verrouillée.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de valider l’écriture.",
      ),
  });
  const reverseEntry = useMutation({
    mutationFn: (id: string) => reverseAccountingEntry(tenant!.id, id),
    onSuccess: async () => {
      setMessage("Contrepassation créée dans l’exercice ouvert.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de contrepasser l’écriture.",
      ),
  });
  const discardDraft = useMutation({
    mutationFn: (id: string) => discardAccountingDraft(tenant!.id, id),
    onSuccess: async () => {
      setMessage("Brouillon supprimé.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de supprimer le brouillon.",
      ),
  });
  const closePeriod = useMutation({
    mutationFn: (id: string) => closeAccountingPeriod(tenant!.id, id),
    onSuccess: async () => {
      setMessage("Exercice clôturé. Les nouvelles écritures y sont bloquées.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible de clôturer l’exercice.",
      ),
  });
  const createPeriod = useMutation({
    mutationFn: () =>
      createAccountingPeriod(tenant!.id, new Date().getFullYear()),
    onSuccess: async () => {
      setMessage("Exercice civil initialisé.");
      await invalidate();
    },
    onError: (error) =>
      setMessage(
        error instanceof Error
          ? error.message
          : "Impossible d’initialiser l’exercice.",
      ),
  });

  function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (
      entryForm.lines.length < 2 ||
      entryForm.lines.some(
        (line) =>
          !line.accounting_account_id || line.debit > 0 === line.credit > 0,
      )
    ) {
      setMessage(
        "Chaque ligne doit choisir un compte et comporter soit un débit, soit un crédit.",
      );
      return;
    }
    if (
      entryForm.lines.reduce((total, line) => total + line.debit, 0) !==
      entryForm.lines.reduce((total, line) => total + line.credit, 0)
    ) {
      setMessage("Le total des débits doit être égal au total des crédits.");
      return;
    }
    saveEntry.mutate();
  }

  if (!can("finance.ledger.view"))
    return (
      <main className="p-8 text-sm text-slate-600">
        Vous n’avez pas accès au grand livre.
      </main>
    );

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">
            {tenant?.name ?? "Établissement"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-950">
            Comptabilité générale
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Plan comptable, journaux, écritures et balance. Les exercices
            suivent l’année civile.
          </p>
        </div>
        <Link
          href="/dashboard/accounting"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
        >
          Retour aux encaissements
        </Link>
      </header>
      {message && (
        <p
          role="status"
          className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"
        >
          {message}
        </p>
      )}
      <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_2fr_auto]">
        <label className={labelClass}>
          Exercice
          <select
            className={inputClass}
            value={activePeriod}
            onChange={(event) => setPeriodId(event.target.value)}
          >
            {(periods.data ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.year} · {item.status === "open" ? "Ouvert" : "Clôturé"}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <article className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Total débit</p>
            <p className="mt-2 text-xl font-semibold">
              {money(trialBalance.data?.total_debit ?? "0")}
            </p>
          </article>
          <article className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Total crédit</p>
            <p className="mt-2 text-xl font-semibold">
              {money(trialBalance.data?.total_credit ?? "0")}
            </p>
          </article>
        </div>
        {canManage &&
          activePeriod &&
          periods.data?.find((item) => item.id === activePeriod)?.status ===
            "open" && (
            <button
              type="button"
              disabled={closePeriod.isPending}
              onClick={() => {
                if (window.confirm("Clôturer définitivement cet exercice ?"))
                  closePeriod.mutate(activePeriod);
              }}
              className="self-end rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700"
            >
              Clôturer l’exercice
            </button>
          )}
        {canManage && !periods.data?.length && (
          <button
            type="button"
            disabled={createPeriod.isPending}
            onClick={() => createPeriod.mutate()}
            className="self-end rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Initialiser l’exercice {new Date().getFullYear()}
          </button>
        )}
      </section>
      {canManage && (
        <div className="grid gap-6 xl:grid-cols-2">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              createAccount.mutate();
            }}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-lg font-semibold">
              Ajouter un compte SYSCOHADA
            </h2>
            <p className="text-sm text-slate-500">
              Saisissez le code et le libellé conformes au plan comptable de
              l’école.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Code
                <input
                  required
                  pattern="[1-9][0-9]{0,11}"
                  className={inputClass}
                  value={accountForm.code}
                  onChange={(event) =>
                    setAccountForm({ ...accountForm, code: event.target.value })
                  }
                />
              </label>
              <label className={labelClass}>
                Libellé
                <input
                  required
                  maxLength={160}
                  className={inputClass}
                  value={accountForm.name}
                  onChange={(event) =>
                    setAccountForm({ ...accountForm, name: event.target.value })
                  }
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={accountForm.is_postable}
                onChange={(event) =>
                  setAccountForm({
                    ...accountForm,
                    is_postable: event.target.checked,
                  })
                }
              />
              Compte imputable aux écritures
            </label>
            <button className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white">
              Ajouter le compte
            </button>
          </form>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              createJournal.mutate();
            }}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-lg font-semibold">Ajouter un journal</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={labelClass}>
                Code
                <input
                  required
                  maxLength={12}
                  className={inputClass}
                  value={journalForm.code}
                  onChange={(event) =>
                    setJournalForm({ ...journalForm, code: event.target.value })
                  }
                />
              </label>
              <label className={labelClass}>
                Nom
                <input
                  required
                  maxLength={100}
                  className={inputClass}
                  value={journalForm.name}
                  onChange={(event) =>
                    setJournalForm({ ...journalForm, name: event.target.value })
                  }
                />
              </label>
              <label className={labelClass}>
                Type
                <select
                  className={inputClass}
                  value={journalForm.type}
                  onChange={(event) =>
                    setJournalForm({ ...journalForm, type: event.target.value })
                  }
                >
                  <option value="sales">Ventes</option>
                  <option value="purchases">Achats</option>
                  <option value="cash">Caisse</option>
                  <option value="bank">Banque</option>
                  <option value="general">Opérations diverses</option>
                </select>
              </label>
            </div>
            <button className="rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white">
              Ajouter le journal
            </button>
          </form>
        </div>
      )}
      {canManage && (
        <form
          onSubmit={submitEntry}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div>
            <h2 className="text-lg font-semibold">Nouvelle écriture</h2>
            <p className="mt-1 text-sm text-slate-500">
              Le brouillon ne modifie pas le grand livre tant qu’il n’est pas
              validé.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <label className={labelClass}>
              Référence
              <input
                required
                maxLength={40}
                className={inputClass}
                value={entryForm.reference}
                onChange={(event) =>
                  setEntryForm({ ...entryForm, reference: event.target.value })
                }
              />
            </label>
            <label className={labelClass}>
              Date
              <input
                required
                type="date"
                className={inputClass}
                value={entryForm.entry_date}
                onChange={(event) =>
                  setEntryForm({ ...entryForm, entry_date: event.target.value })
                }
              />
            </label>
            <label className={labelClass}>
              Journal
              <select
                required
                className={inputClass}
                value={entryForm.accounting_journal_id}
                onChange={(event) =>
                  setEntryForm({
                    ...entryForm,
                    accounting_journal_id: event.target.value,
                  })
                }
              >
                <option value="">Choisir…</option>
                {(journals.data ?? [])
                  .filter((item) => item.is_active)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} · {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className={labelClass}>
              Pièce justificative
              <input
                required
                maxLength={100}
                className={inputClass}
                value={entryForm.source_reference}
                onChange={(event) =>
                  setEntryForm({
                    ...entryForm,
                    source_reference: event.target.value,
                  })
                }
              />
            </label>
            <label className={labelClass}>
              Libellé
              <input
                required
                maxLength={500}
                className={inputClass}
                value={entryForm.description}
                onChange={(event) =>
                  setEntryForm({
                    ...entryForm,
                    description: event.target.value,
                  })
                }
              />
            </label>
          </div>
          <div className="space-y-3">
            {entryForm.lines.map((line, index) => (
              <div
                key={index}
                className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[2fr_1.4fr_1fr_1fr_auto]"
              >
                <label className={labelClass}>
                  Compte
                  <select
                    required
                    className={inputClass}
                    value={line.accounting_account_id}
                    onChange={(event) =>
                      setEntryForm((form) => ({
                        ...form,
                        lines: form.lines.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                accounting_account_id: event.target.value,
                              }
                            : item,
                        ),
                      }))
                    }
                  >
                    <option value="">Choisir un compte…</option>
                    {writableAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.code} · {account.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className={labelClass}>
                  Libellé de ligne
                  <input
                    className={inputClass}
                    value={line.description ?? ""}
                    onChange={(event) =>
                      setEntryForm((form) => ({
                        ...form,
                        lines: form.lines.map((item, i) =>
                          i === index
                            ? { ...item, description: event.target.value }
                            : item,
                        ),
                      }))
                    }
                  />
                </label>
                <label className={labelClass}>
                  Débit
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={inputClass}
                    value={line.debit || ""}
                    onChange={(event) =>
                      setEntryForm((form) => ({
                        ...form,
                        lines: form.lines.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                debit: Number(event.target.value),
                                credit: 0,
                              }
                            : item,
                        ),
                      }))
                    }
                  />
                </label>
                <label className={labelClass}>
                  Crédit
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={inputClass}
                    value={line.credit || ""}
                    onChange={(event) =>
                      setEntryForm((form) => ({
                        ...form,
                        lines: form.lines.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                credit: Number(event.target.value),
                                debit: 0,
                              }
                            : item,
                        ),
                      }))
                    }
                  />
                </label>
                {entryForm.lines.length > 2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setEntryForm((form) => ({
                        ...form,
                        lines: form.lines.filter((_, i) => i !== index),
                      }))
                    }
                    className="self-end px-2 py-2 text-sm text-rose-700"
                  >
                    Retirer
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setEntryForm((form) => ({
                  ...form,
                  lines: [...form.lines, emptyLine()],
                }))
              }
              className="text-sm font-semibold text-blue-800"
            >
              + Ajouter une ligne
            </button>
            <p className="text-sm font-semibold">
              Débit{" "}
              {money(
                String(
                  entryForm.lines.reduce((sum, line) => sum + line.debit, 0),
                ),
              )}{" "}
              · Crédit{" "}
              {money(
                String(
                  entryForm.lines.reduce((sum, line) => sum + line.credit, 0),
                ),
              )}
            </p>
            <button
              disabled={saveEntry.isPending || !activePeriod}
              className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              Enregistrer en brouillon
            </button>
          </div>
        </form>
      )}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h2 className="text-lg font-semibold">Balance générale</h2>
        </div>
        {trialBalance.isPending ? (
          <p className="p-5 text-sm text-slate-500">Chargement…</p>
        ) : !trialBalance.data?.accounts.length ? (
          <p className="p-5 text-sm text-slate-500">
            Aucune écriture validée pour cet exercice.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Compte</th>
                  <th className="px-4 py-3">Libellé</th>
                  <th className="px-4 py-3 text-right">Débit</th>
                  <th className="px-4 py-3 text-right">Crédit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialBalance.data.accounts.map((row) => (
                  <tr key={row.account_id}>
                    <td className="px-4 py-3 font-medium">{row.code}</td>
                    <td className="px-4 py-3">{row.name}</td>
                    <td className="px-4 py-3 text-right">{money(row.debit)}</td>
                    <td className="px-4 py-3 text-right">
                      {money(row.credit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h2 className="text-lg font-semibold">Journal des écritures</h2>
        </div>
        {entries.isPending ? (
          <p className="p-5 text-sm text-slate-500">Chargement…</p>
        ) : !entries.data?.data.length ? (
          <p className="p-5 text-sm text-slate-500">
            Aucune écriture dans cet exercice.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Référence</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Journal</th>
                  <th className="px-4 py-3">Pièce</th>
                  <th className="px-4 py-3">Libellé</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.data.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 font-medium">{entry.reference}</td>
                    <td className="px-4 py-3">{entry.entry_date}</td>
                    <td className="px-4 py-3">{entry.journal?.name}</td>
                    <td className="px-4 py-3">{entry.source_reference}</td>
                    <td className="px-4 py-3">{entry.description}</td>
                    <td className="px-4 py-3">
                      {entry.status === "draft" ? "Brouillon" : "Validée"}
                    </td>
                    <td className="px-4 py-3">
                      {canManage && entry.status === "draft" && (
                        <>
                          <button
                            type="button"
                            disabled={postEntry.isPending}
                            onClick={() => postEntry.mutate(entry.id)}
                            className="font-semibold text-blue-800"
                          >
                            Valider
                          </button>
                          <button
                            type="button"
                            disabled={discardDraft.isPending}
                            onClick={() => {
                              if (window.confirm("Supprimer ce brouillon ?"))
                                discardDraft.mutate(entry.id);
                            }}
                            className="ml-3 font-semibold text-rose-700"
                          >
                            Supprimer le brouillon
                          </button>
                        </>
                      )}
                      {canManage &&
                        entry.status === "posted" &&
                        entry.reversal_of_id == null && (
                          <button
                            type="button"
                            disabled={reverseEntry.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Créer une contrepassation pour cette écriture ?",
                                )
                              )
                                reverseEntry.mutate(entry.id);
                            }}
                            className="ml-3 font-semibold text-rose-700"
                          >
                            Contrepasser
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
