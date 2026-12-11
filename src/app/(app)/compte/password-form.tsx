"use client";

import { useActionState } from "react";
import { changePassword, type AuthState } from "@/app/auth/actions";

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function PasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(changePassword, {});
  return (
    <form action={action} className="max-w-sm space-y-3">
      <label className="flex flex-col gap-1 text-sm">Mot de passe actuel<input type="password" name="current" autoComplete="current-password" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Nouveau mot de passe (10 caractères minimum)<input type="password" name="next" autoComplete="new-password" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Confirmation<input type="password" name="confirm" autoComplete="new-password" className={input} /></label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-brand-700">Mot de passe modifié.</p>}
      <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Changer le mot de passe</button>
    </form>
  );
}
