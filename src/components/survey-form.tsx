"use client";

import { useActionState } from "react";
import type { Question } from "@/lib/surveys";

type State = { error?: string; ok?: boolean };

export function SurveyForm({ questions, action }: { questions: Question[]; action: (s: State, f: FormData) => Promise<State> }) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.ok) return <p className="rounded-md bg-brand-50 px-4 py-3 text-brand-700">Merci, vos réponses ont été enregistrées.</p>;
  return (
    <form action={formAction} className="space-y-6">
      {questions.map((q, i) => (
        <fieldset key={q.id} className="space-y-2">
          <legend className="text-sm font-medium">
            {i + 1}. {q.label}
            {q.type === "text" && q.optional && <span className="text-slate-400"> (facultatif)</span>}
          </legend>
          {q.type === "scale" && (
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="radio" name={q.id} value={n} className="sr-only" />
                  {n}
                </label>
              ))}
              <span className="self-center text-xs text-slate-500">1 = pas du tout, 5 = tout à fait</span>
            </div>
          )}
          {q.type === "yesno" && (
            <div className="flex gap-2">
              {["oui", "non"].map((v) => (
                <label key={v} className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-sm capitalize has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="radio" name={q.id} value={v} className="sr-only" />
                  {v}
                </label>
              ))}
            </div>
          )}
          {q.type === "choice" && (
            <div className="flex flex-wrap gap-2">
              {q.options.map((o) => (
                <label key={o} className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                  <input type="radio" name={q.id} value={o} className="sr-only" />
                  {o}
                </label>
              ))}
            </div>
          )}
          {q.type === "text" && <textarea name={q.id} rows={3} maxLength={2000} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />}
        </fieldset>
      ))}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="rounded-md bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">Envoyer mes réponses</button>
    </form>
  );
}
