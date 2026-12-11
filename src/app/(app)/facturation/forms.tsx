"use client";

import { useActionState } from "react";
import type { BillingState } from "./actions";
import { paymentMethods } from "@/lib/billing";

type Action = (s: BillingState, f: FormData) => Promise<BillingState>;
type Opt = { value: string; label: string };
const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
export const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

function Err({ state }: { state: BillingState }) {
  return state.error ? <p className="w-full text-sm text-red-600">{state.error}</p> : null;
}

export function PayerForm({ action, groups, submitLabel, sessions }: { action: Action; groups: { label: string; options: Opt[] }[]; submitLabel: string; sessions?: Opt[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Client
        <select name="payer" className={input}>
          <option value="">—</option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      {sessions && (
        <label className="flex flex-col gap-1 text-sm">
          Session (facultatif)
          <select name="sessionId" className={input}>
            <option value="">—</option>
            {sessions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
      )}
      <button disabled={pending} className={button}>{submitLabel}</button>
      <Err state={state} />
    </form>
  );
}

export function LineForm({ action, vatExempt }: { action: Action; vatExempt: boolean }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-1 flex-col gap-1 text-sm">Libellé<input name="label" className={input} /></label>
      <label className="flex w-20 flex-col gap-1 text-sm">Qté<input name="quantity" defaultValue="1" inputMode="decimal" className={input} /></label>
      <label className="flex w-28 flex-col gap-1 text-sm">Prix HT<input name="unitPrice" inputMode="decimal" className={input} /></label>
      {!vatExempt && <label className="flex w-20 flex-col gap-1 text-sm">TVA %<input name="vatRate" defaultValue="20" inputMode="decimal" className={input} /></label>}
      <button disabled={pending} className={button}>Ajouter</button>
      <Err state={state} />
    </form>
  );
}

export function PaymentForm({ action, defaultAmount }: { action: Action; defaultAmount: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">Date<input type="date" name="paidAt" defaultValue={today} className={input} /></label>
      <label className="flex w-32 flex-col gap-1 text-sm">Montant<input name="amount" defaultValue={defaultAmount} inputMode="decimal" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">
        Mode
        <select name="method" className={input}>{paymentMethods.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Référence<input name="reference" className={input} /></label>
      <button disabled={pending} className={button}>Enregistrer le paiement</button>
      <Err state={state} />
    </form>
  );
}

export function ActionButton({ action, label, className }: { action: (s: BillingState) => Promise<BillingState>; label: string; className?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="inline-flex flex-col gap-1">
      <button disabled={pending} className={className ?? button}>{label}</button>
      <Err state={state} />
    </form>
  );
}
