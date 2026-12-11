"use client";

import { useActionState } from "react";
import { saveOrganization, type OrgState } from "./actions";

const fields = [
  { name: "name", label: "Nom de l'organisme", wide: true },
  { name: "siret", label: "SIRET" },
  { name: "nda", label: "Numéro de déclaration d'activité (NDA)" },
  { name: "address", label: "Adresse", wide: true },
  { name: "postalCode", label: "Code postal" },
  { name: "city", label: "Ville" },
  { name: "email", label: "Email" },
  { name: "phone", label: "Téléphone" },
  { name: "legalNotice", label: "Mentions en pied de document", wide: true, textarea: true },
  { name: "iban", label: "IBAN (affiché sur les factures)" },
  { name: "bic", label: "BIC" },
  { name: "paymentTermDays", label: "Délai de paiement (jours)" },
];

export function OrgForm({ values }: { values: Record<string, string | null | boolean | number> }) {
  const [state, action, pending] = useActionState<OrgState, FormData>(saveOrganization, {});
  return (
    <form action={action} className="grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
      {fields.map((f) => (
        <label key={f.name} className={`flex flex-col gap-1 ${f.wide ? "sm:col-span-2" : ""}`}>
          <span className="text-sm font-medium">{f.label}</span>
          {f.textarea ? (
            <textarea name={f.name} defaultValue={String(values[f.name] ?? "")} rows={3} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
          ) : (
            <input name={f.name} defaultValue={String(values[f.name] ?? "")} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
          )}
        </label>
      ))}
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="vatExempt" defaultChecked={Boolean(values.vatExempt)} />
        <span className="text-sm">Exonéré de TVA (article 261.4.4° a du CGI, formation professionnelle continue)</span>
      </label>
      {state.error && <p className="text-sm text-red-600 sm:col-span-2">{state.error}</p>}
      {state.ok && <p className="text-sm text-brand-700 sm:col-span-2">Paramètres enregistrés.</p>}
      <div className="sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          Enregistrer
        </button>
      </div>
    </form>
  );
}
