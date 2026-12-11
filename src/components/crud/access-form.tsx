"use client";

import { useActionState } from "react";
import type { AccessState } from "./access";

export function AccessForm({ action, hasAccess }: { action: (s: AccessState, f: FormData) => Promise<AccessState>; hasAccess: boolean }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        {hasAccess ? "Nouveau mot de passe" : "Mot de passe provisoire"}
        <input name="password" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
      </label>
      <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
        {hasAccess ? "Réinitialiser l'accès" : "Créer l'accès extranet"}
      </button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="w-full text-sm text-brand-700">{state.ok}</p>}
    </form>
  );
}
