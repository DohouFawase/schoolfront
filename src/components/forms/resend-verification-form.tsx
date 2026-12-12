"use client";

import { useState, type FormEvent } from "react";
import { authPost, type AuthResult } from "../../core/Auth/auth.service";

export function ResendVerificationForm({ initialEmail = "" }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [result, setResult] = useState<AuthResult | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult(await authPost("resend", { email }));
    setBusy(false);
  }
  return <form onSubmit={submit} className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
    <h2 className="text-lg font-semibold text-slate-900">Renvoyer le code</h2>
    <p className="mt-1 text-sm text-slate-500">Vous n’avez pas reçu le message ? Demandez un nouveau code.</p>
    <label htmlFor="resend-email" className="mt-5 block text-sm font-medium text-slate-700">Adresse e-mail</label>
    <input id="resend-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10" />
    {result?.message && <p role="status" className="mt-3 text-sm text-slate-600">{result.message}</p>}
    <button disabled={busy} className="mt-4 rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Envoi…" : "Renvoyer le code"}</button>
  </form>;
}
