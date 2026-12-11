"use client";

import { useActionState } from "react";
import { sessionStatuses, sessionTypes } from "@/lib/session-labels";
import type { SessionFormState } from "./actions";

type Opt = { value: string; label: string };
type Action = (s: SessionFormState, f: FormData) => Promise<SessionFormState>;
const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

export function SessionForm({
  action,
  programs,
  companies,
  values,
  submitLabel,
}: {
  action: Action;
  programs: Opt[];
  companies: Opt[];
  values?: Record<string, string | boolean | null>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = (k: string) => (values?.[k] === null || values?.[k] === undefined ? "" : String(values[k]));
  const err = (k: string) => state.errors?.[k] && <span className="text-xs text-red-600">{state.errors[k]?.join(", ")}</span>;
  return (
    <form action={formAction} className="grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="text-sm font-medium">Formation <span className="text-red-600">*</span></span>
        <select name="programId" defaultValue={v("programId")} className={input}>
          <option value="">—</option>
          {programs.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        {err("programId")}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Type</span>
        <select name="type" defaultValue={v("type") || "INTER"} className={input}>
          {sessionTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Statut</span>
        <select name="status" defaultValue={v("status") || "DRAFT"} className={input}>
          {sessionStatuses.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Entreprise cliente (intra)</span>
        <select name="companyId" defaultValue={v("companyId")} className={input}>
          <option value="">—</option>
          {companies.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Référence</span>
        <input name="reference" defaultValue={v("reference")} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Lieu</span>
        <input name="location" defaultValue={v("location")} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Places maximum</span>
        <input name="maxLearners" inputMode="numeric" defaultValue={v("maxLearners")} className={input} />
        {err("maxLearners")}
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Tarif HT par stagiaire (€)</span>
        <input name="priceExclTax" inputMode="decimal" defaultValue={v("priceExclTax")} placeholder="Tarif de la formation par défaut" className={input} />
        {err("priceExclTax")}
      </label>
      <label className="flex items-center gap-2 self-end">
        <input type="checkbox" name="isRemote" defaultChecked={Boolean(values?.isRemote)} />
        <span className="text-sm">Session à distance</span>
      </label>
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <button disabled={pending} className={button}>{pending ? "Enregistrement…" : submitLabel}</button>
      </div>
    </form>
  );
}

export function SlotForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">Date<input type="date" name="date" required className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Début<input type="time" name="start" defaultValue="09:00" required className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Fin<input type="time" name="end" defaultValue="12:30" required className={input} /></label>
      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="isRemote" />À distance</label>
      <button disabled={pending} className={button}>Ajouter le créneau</button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

export function EnrollmentForm({ action, learners, funders }: { action: Action; learners: Opt[]; funders: Opt[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Stagiaire
        <select name="learnerId" className={input}>
          <option value="">—</option>
          {learners.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Financeur
        <select name="funderId" className={input}>
          <option value="">Aucun (paiement direct)</option>
          {funders.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Montant pris en charge HT
        <input name="fundedAmount" inputMode="decimal" placeholder="Tout le prix" className={`${input} w-36`} />
      </label>
      <button disabled={pending} className={button}>Inscrire</button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
