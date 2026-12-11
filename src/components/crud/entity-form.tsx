"use client";

import { useActionState } from "react";
import { entities, type EntityKind } from "@/lib/entities";
import type { CrudState } from "./actions";

type Props = {
  kind: EntityKind;
  action: (state: CrudState, formData: FormData) => Promise<CrudState>;
  values?: Record<string, unknown>;
  relations?: Record<string, { value: string; label: string }[]>;
  submitLabel: string;
};

const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";

export function EntityForm({ kind, action, values, relations, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = (k: string) => (values?.[k] === null || values?.[k] === undefined ? "" : String(values[k]));

  return (
    <form action={formAction} className="grid max-w-3xl grid-cols-1 gap-5 sm:grid-cols-2">
      {entities[kind].fields.map((f) => {
        const error = state.errors?.[f.name];
        if (f.type === "checkbox")
          return (
            <label key={f.name} className="flex items-center gap-2 sm:col-span-2">
              <input type="checkbox" name={f.name} defaultChecked={Boolean(values?.[f.name])} />
              <span className="text-sm">{f.label}</span>
            </label>
          );
        const options = f.options ?? (f.relation ? relations?.[f.relation] : undefined) ?? [];
        return (
          <label key={f.name} className={`flex flex-col gap-1 ${f.type === "textarea" || f.wide ? "sm:col-span-2" : ""}`}>
            <span className="text-sm font-medium">
              {f.label}
              {f.required && <span className="text-red-600"> *</span>}
            </span>
            {f.type === "textarea" ? (
              <textarea name={f.name} defaultValue={v(f.name)} rows={3} className={input} />
            ) : f.type === "select" ? (
              <select name={f.name} defaultValue={v(f.name)} className={input}>
                <option value="">—</option>
                {options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.type === "email" ? "email" : "text"}
                inputMode={f.type === "number" ? "decimal" : undefined}
                defaultValue={v(f.name)}
                className={input}
              />
            )}
            {error && <span className="text-xs text-red-600">{error}</span>}
          </label>
        );
      })}
      <div className="sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
          {pending ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
