"use client";

import { useActionState } from "react";
import type { ApiState } from "./actions";

type Action = (s: ApiState, f: FormData) => Promise<ApiState>;
const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

function Result({ state }: { state: ApiState }) {
  return (
    <>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
      {state.secret && (
        <div className="w-full space-y-1 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
          <p>{state.message}</p>
          <code className="block select-all break-all rounded bg-white px-2 py-1 font-mono text-xs">{state.secret}</code>
        </div>
      )}
    </>
  );
}

export function ApiKeyForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">Nom de la clé<input name="name" placeholder="Site web, outil comptable…" className={input} /></label>
      <button disabled={pending} className={button}>Générer une clé</button>
      <Result state={state} />
    </form>
  );
}

export function WebhookForm({ action, events }: { action: Action; events: { value: string; label: string }[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-3">
      <label className="flex flex-col gap-1 text-sm">Adresse de réception (HTTPS)<input name="url" placeholder="https://exemple.fr/webhooks/da-format" className={input} /></label>
      <fieldset className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {events.map((e) => (
          <label key={e.value} className="flex items-center gap-2"><input type="checkbox" name="events" value={e.value} />{e.label} <code className="text-xs text-slate-500">{e.value}</code></label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>Ajouter le webhook</button>
        <Result state={state} />
      </div>
    </form>
  );
}
