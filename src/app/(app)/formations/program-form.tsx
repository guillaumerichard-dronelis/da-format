"use client";

import { useActionState } from "react";
import type { FormState } from "./actions";

type Program = Record<string, unknown> | null;

const fields: { name: string; label: string; type?: "textarea" | "number"; hint?: string; required?: boolean }[] = [
  { name: "title", label: "Intitulé de la formation", required: true },
  { name: "reference", label: "Référence interne" },
  { name: "subtitle", label: "Sous-titre" },
  { name: "durationHours", label: "Durée (heures)", type: "number", required: true },
  { name: "durationDays", label: "Durée (jours)", type: "number" },
  { name: "priceExclTax", label: "Tarif HT par stagiaire (€)", type: "number" },
  { name: "objectives", label: "Objectifs pédagogiques", type: "textarea", hint: "Ce que le stagiaire saura faire à l'issue de la formation" },
  { name: "prerequisites", label: "Prérequis", type: "textarea" },
  { name: "targetAudience", label: "Public visé", type: "textarea" },
  { name: "content", label: "Contenu (programme détaillé)", type: "textarea" },
  { name: "teachingMethods", label: "Méthodes et moyens pédagogiques", type: "textarea" },
  { name: "evaluationMethods", label: "Modalités d'évaluation", type: "textarea" },
  { name: "accessibility", label: "Accessibilité aux personnes en situation de handicap", type: "textarea" },
  { name: "accessDelay", label: "Délai d'accès", hint: "Ex. : 15 jours après la signature de la convention" },
  { name: "nsfCode", label: "Code NSF (spécialité)", hint: "Pour le BPF, ex. : 315 (ressources humaines, gestion du personnel)" },
];

export function ProgramForm({
  action,
  program,
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  program?: Program;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const value = (k: string) => (program?.[k] === null || program?.[k] === undefined ? "" : String(program[k]));

  return (
    <form action={formAction} className="grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
      {fields.map((f) => (
        <label key={f.name} className={`flex flex-col gap-1 ${f.type === "textarea" ? "sm:col-span-2" : ""}`}>
          <span className="text-sm font-medium">
            {f.label}
            {f.required && <span className="text-red-600"> *</span>}
          </span>
          {f.type === "textarea" ? (
            <textarea name={f.name} defaultValue={value(f.name)} rows={4} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
          ) : (
            <input
              name={f.name}
              defaultValue={value(f.name)}
              inputMode={f.type === "number" ? "decimal" : undefined}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          )}
          {f.hint && <span className="text-xs text-slate-500">{f.hint}</span>}
          {state.errors?.[f.name] && <span className="text-xs text-red-600">{state.errors[f.name]?.join(", ")}</span>}
        </label>
      ))}
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="isPublished" defaultChecked={Boolean(program?.isPublished)} />
        <span className="text-sm">Publier dans le catalogue en ligne</span>
      </label>
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="certifying" defaultChecked={Boolean(program?.certifying)} />
        <span className="text-sm">Formation certifiante (RNCP ou répertoire spécifique)</span>
      </label>
      <div className="sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {pending ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
