"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { CrmState } from "./actions";
import { stages, sources } from "@/lib/crm";

type Action = (s: CrmState, f: FormData) => Promise<CrmState>;
type Opt = { value: string; label: string };
const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
export const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

function Msg({ state, ok }: { state: CrmState; ok?: string }) {
  if (state.error) return <p className="w-full text-sm text-red-600">{state.error}</p>;
  if (state.ok && ok) return <p className="w-full text-sm text-emerald-700">{ok}</p>;
  return null;
}

/** Réinitialise le formulaire après un envoi réussi. */
function useResetOnOk(state: CrmState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export type OpportunityValues = {
  title?: string; source?: string | null; companyId?: string | null; programId?: string | null;
  contactName?: string | null; email?: string | null; phone?: string | null; learnersCount?: number | null;
  amount?: string | null; expectedAt?: string | null; message?: string | null;
};

export function OpportunityForm({ action, companies, programs, values = {}, submitLabel }: { action: Action; companies: Opt[]; programs: Opt[]; values?: OpportunityValues; submitLabel: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const field = (name: keyof OpportunityValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input name={name} defaultValue={(values[name] as string | number | null | undefined) ?? ""} className={input} {...props} />
    </label>
  );
  return (
    <form action={formAction} className="grid max-w-3xl grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <div className="sm:col-span-2">{field("title", "Intitulé *", { required: true, placeholder: "Ex. : Formation sécurité – 8 salariés" })}</div>
      <label className="flex flex-col gap-1 text-sm">
        Entreprise
        <select name="companyId" defaultValue={values.companyId ?? ""} className={input}>
          <option value="">—</option>
          {companies.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Formation souhaitée
        <select name="programId" defaultValue={values.programId ?? ""} className={input}>
          <option value="">—</option>
          {programs.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
      {field("contactName", "Contact")}
      {field("email", "E-mail", { type: "email" })}
      {field("phone", "Téléphone")}
      <label className="flex flex-col gap-1 text-sm">
        Origine
        <select name="source" defaultValue={values.source ?? ""} className={input}>
          <option value="">—</option>
          {[...new Set([...sources, ...(values.source ? [values.source] : [])])].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      {field("learnersCount", "Nombre de stagiaires", { inputMode: "numeric" })}
      {field("amount", "Montant estimé HT (€)", { inputMode: "decimal" })}
      {field("expectedAt", "Signature espérée le", { type: "date" })}
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">
        Besoin exprimé
        <textarea name="message" rows={3} defaultValue={values.message ?? ""} className={input} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={button}>{submitLabel}</button>
        <Msg state={state} ok="Enregistré" />
      </div>
    </form>
  );
}

export function StageForm({ action, current, lostReason }: { action: Action; current: string; lostReason: string | null }) {
  const [state, formAction, pending] = useActionState(action, {});
  const [stage, setStage] = useState(current);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Étape
        <select name="stage" value={stage} onChange={(e) => setStage(e.target.value)} className={input}>
          {stages.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      {stage === "LOST" && (
        <label className="flex flex-1 flex-col gap-1 text-sm">
          Raison de la perte
          <input name="lostReason" defaultValue={lostReason ?? ""} className={input} placeholder="Prix, délai, concurrent…" />
        </label>
      )}
      <button disabled={pending} className={button}>Mettre à jour</button>
      <Msg state={state} />
    </form>
  );
}

export function TaskForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-1 flex-col gap-1 text-sm">Nouvelle tâche<input name="title" className={input} placeholder="Rappeler, envoyer le programme…" /></label>
      <label className="flex flex-col gap-1 text-sm">Échéance<input name="dueAt" type="date" className={input} /></label>
      <button disabled={pending} className={button}>Ajouter</button>
      <Msg state={state} />
    </form>
  );
}

export function NoteForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useResetOnOk(state);
  return (
    <form ref={ref} action={formAction} className="space-y-2">
      <textarea name="body" rows={3} className={`${input} w-full`} placeholder="Compte rendu d'appel, échange…" />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={button}>Ajouter la note</button>
        <Msg state={state} />
      </div>
    </form>
  );
}

export function QuoteButton({ action, disabledReason }: { action: Action; disabledReason?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-3">
      <button disabled={pending || !!disabledReason} title={disabledReason} className={button}>Créer un devis</button>
      {disabledReason && <span className="text-sm text-slate-500">{disabledReason}</span>}
      <Msg state={state} />
    </form>
  );
}
