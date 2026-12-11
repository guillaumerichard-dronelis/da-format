"use client";

import { useActionState } from "react";
import { saveCatalog, type OrgState } from "./actions";

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function CatalogForm({ slug, enabled, intro, publicUrl }: { slug: string | null; enabled: boolean; intro: string | null; publicUrl: string | null }) {
  const [state, action, pending] = useActionState<OrgState, FormData>(saveCatalog, {});
  return (
    <form action={action} className="grid max-w-3xl grid-cols-1 gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Adresse du catalogue</span>
        <span className="flex items-center gap-1 text-sm text-slate-500">
          /catalogue/<input name="catalogSlug" defaultValue={slug ?? ""} placeholder="mon-organisme" className={`${input} flex-1`} />
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Texte d&apos;accueil</span>
        <textarea name="catalogIntro" rows={3} defaultValue={intro ?? ""} className={input} />
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="catalogEnabled" defaultChecked={enabled} />
        <span className="text-sm">Publier le catalogue (seules les formations marquées « publiées » y figurent)</span>
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-brand-700">Catalogue enregistré.</p>}
      <div className="flex items-center gap-4">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Enregistrer</button>
        {publicUrl && enabled && <a href={publicUrl} target="_blank" className="text-sm text-brand-700 hover:underline">Voir le catalogue public ↗</a>}
      </div>
    </form>
  );
}
