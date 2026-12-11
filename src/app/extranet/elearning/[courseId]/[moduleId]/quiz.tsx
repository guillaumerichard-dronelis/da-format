"use client";

import { useActionState } from "react";
import type { QuizState } from "../../actions";

type Q = { text: string; choices: string[]; multiple: boolean };

export function Quiz({ action, questions, passScore }: { action: (s: QuizState, f: FormData) => Promise<QuizState>; questions: Q[]; passScore: number }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      {questions.map((q, i) => {
        const r = state.results?.[i];
        return (
          <fieldset key={i} className={`space-y-2 rounded-lg border bg-white p-4 ${r === undefined ? "border-slate-200" : r ? "border-emerald-400" : "border-red-300"}`}>
            <legend className="px-1 text-sm font-semibold">
              {i + 1}. {q.text} {q.multiple && <span className="font-normal text-slate-500">(plusieurs réponses possibles)</span>}
            </legend>
            {q.choices.map((c, j) => (
              <label key={j} className="flex items-center gap-2 text-sm">
                <input type={q.multiple ? "checkbox" : "radio"} name={`q${i}`} value={j} />
                {c}
              </label>
            ))}
            {r !== undefined && <p className={`text-xs ${r ? "text-emerald-700" : "text-red-600"}`}>{r ? "Bonne réponse" : "Réponse incorrecte"}</p>}
          </fieldset>
        );
      })}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.score !== undefined && (
        <p className={`rounded-md p-3 text-sm ${state.passed ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          Score : {state.score} % (seuil {passScore} %). {state.passed ? "Quiz réussi, module validé." : "Vous pouvez retenter le quiz."}
        </p>
      )}
      <button disabled={pending} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
        {state.score !== undefined ? "Valider à nouveau" : "Valider mes réponses"}
      </button>
    </form>
  );
}
