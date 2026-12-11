"use client";

import { useActionState } from "react";
import { addEvidence, type EvidenceState } from "./actions";

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function EvidenceForm({ indicators }: { indicators: { n: number; title: string }[] }) {
  const [state, action, pending] = useActionState<EvidenceState, FormData>(addEvidence, {});
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        Indicateur
        <select name="indicator" className={input}>{indicators.map((i) => <option key={i.n} value={i.n}>{i.n}. {i.title}</option>)}</select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Preuve (titre)<input name="title" placeholder="Ex. : abonnement veille juridique Centre Inffo" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Lien vers le document<input name="fileUrl" placeholder="https://…" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">Commentaire<textarea name="note" rows={2} className={input} /></label>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Ajouter la preuve</button>
        {state.error && <span className="text-sm text-red-600">{state.error}</span>}
        {state.ok && <span className="text-sm text-brand-700">Preuve ajoutée.</span>}
      </div>
    </form>
  );
}
