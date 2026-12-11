"use client";

import { useActionState } from "react";
import type { RequestState } from "../../actions";

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function RequestForm({ action, sessions, defaultSession }: { action: (s: RequestState, f: FormData) => Promise<RequestState>; sessions: { value: string; label: string }[]; defaultSession?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.ok)
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        Merci, votre demande a bien été envoyée. Nous revenons vers vous rapidement.
      </div>
    );
  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm">Nom et prénom *<input name="contactName" required className={input} autoComplete="name" /></label>
      <label className="flex flex-col gap-1 text-sm">Entreprise<input name="companyName" className={input} autoComplete="organization" /></label>
      <label className="flex flex-col gap-1 text-sm">E-mail *<input name="email" type="email" required className={input} autoComplete="email" /></label>
      <label className="flex flex-col gap-1 text-sm">Téléphone<input name="phone" className={input} autoComplete="tel" /></label>
      <label className="flex flex-col gap-1 text-sm">
        Session
        <select name="sessionId" defaultValue={defaultSession ?? ""} className={input}>
          <option value="">Je souhaite être recontacté (autres dates, intra)</option>
          {sessions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Nombre de participants<input name="learnersCount" defaultValue="1" inputMode="numeric" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">Votre besoin<textarea name="message" rows={3} className={input} /></label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <label className="flex items-start gap-2 text-xs text-slate-600 sm:col-span-2">
        <input type="checkbox" name="consent" className="mt-0.5" />
        J&apos;accepte que mes coordonnées soient utilisées pour traiter ma demande. Elles ne sont pas transmises à des tiers.
      </label>
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Envoyer ma demande</button>
      </div>
    </form>
  );
}
