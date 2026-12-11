"use client";

import { useActionState } from "react";
import { createUser, type UserState } from "./actions";

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function UserForm() {
  const [state, action, pending] = useActionState<UserState, FormData>(createUser, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">Nom<input name="name" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">Email<input name="email" type="email" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">
        Rôle
        <select name="role" className={input}><option value="MANAGER">Gestionnaire</option><option value="ADMIN">Administrateur</option></select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Mot de passe provisoire<input name="password" className={input} /></label>
      <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Créer le compte</button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="w-full text-sm text-brand-700">{state.ok}</p>}
    </form>
  );
}
