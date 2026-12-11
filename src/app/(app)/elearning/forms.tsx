"use client";

import { useActionState, useState } from "react";
import type { ElState } from "./actions";
import { moduleKinds, type QuizQuestion } from "@/lib/elearning";

type Action = (s: ElState, f: FormData) => Promise<ElState>;
type Opt = { value: string; label: string };
const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
const button = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50";

function Msg({ state }: { state: ElState }) {
  if (state.error) return <p className="w-full text-sm text-red-600">{state.error}</p>;
  if (state.ok) return <p className="w-full text-sm text-emerald-700">Enregistré</p>;
  return null;
}

export function CourseForm({ action, programs, values = {}, submitLabel }: {
  action: Action; programs: Opt[]; submitLabel: string;
  values?: { title?: string; description?: string | null; programId?: string | null; estimatedHours?: string | null };
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="grid max-w-3xl grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">Titre *<input name="title" required defaultValue={values.title ?? ""} className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">
        Formation associée
        <select name="programId" defaultValue={values.programId ?? ""} className={input}>
          <option value="">—</option>
          {programs.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">Durée estimée (heures)<input name="estimatedHours" inputMode="decimal" defaultValue={values.estimatedHours ?? ""} className={input} /></label>
      <label className="flex flex-col gap-1 text-sm sm:col-span-2">Présentation<textarea name="description" rows={3} defaultValue={values.description ?? ""} className={input} /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={button}>{submitLabel}</button>
        <Msg state={state} />
      </div>
    </form>
  );
}

export function AddModuleForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-1 flex-col gap-1 text-sm">Nouveau module<input name="title" placeholder="Titre du module" className={input} /></label>
      <label className="flex flex-col gap-1 text-sm">
        Type
        <select name="kind" className={input}>{moduleKinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
      </label>
      <button disabled={pending} className={button}>Ajouter</button>
      <Msg state={state} />
    </form>
  );
}

export function ModuleForm({ action, kind, values }: {
  action: Action; kind: string;
  values: { title: string; content: string | null; url: string | null; passScore: number | null; questions: QuizQuestion[] };
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [questions, setQuestions] = useState<QuizQuestion[]>(values.questions.length ? values.questions : [{ text: "", choices: ["", ""], correct: [0] }]);
  const update = (i: number, q: Partial<QuizQuestion>) => setQuestions((qs) => qs.map((x, k) => (k === i ? { ...x, ...q } : x)));
  return (
    <form action={formAction} className="max-w-3xl space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      <label className="flex flex-col gap-1 text-sm">Titre *<input name="title" required defaultValue={values.title} className={input} /></label>
      {(kind === "VIDEO" || kind === "LINK") && (
        <label className="flex flex-col gap-1 text-sm">
          {kind === "VIDEO" ? "Adresse de la vidéo (YouTube, Vimeo ou fichier .mp4)" : "Adresse de la ressource"} *
          <input name="url" defaultValue={values.url ?? ""} placeholder="https://" className={input} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm">
        {kind === "TEXT" ? "Contenu du chapitre" : kind === "QUIZ" ? "Consigne (facultatif)" : "Texte d'accompagnement (facultatif)"}
        <textarea name="content" rows={kind === "TEXT" ? 14 : 3} defaultValue={values.content ?? ""} className={input} />
        {kind === "TEXT" && <span className="text-xs text-slate-500">Les sauts de ligne sont conservés. Une ligne commençant par « # » devient un intertitre.</span>}
      </label>
      {kind === "QUIZ" && (
        <div className="space-y-4">
          <label className="flex w-48 flex-col gap-1 text-sm">Seuil de réussite (%)<input name="passScore" defaultValue={values.passScore ?? 70} inputMode="numeric" className={input} /></label>
          <input type="hidden" name="questions" value={JSON.stringify(questions)} />
          {questions.map((q, i) => (
            <fieldset key={i} className="space-y-2 rounded-md border border-slate-200 p-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Q{i + 1}</span>
                <input value={q.text} onChange={(e) => update(i, { text: e.target.value })} placeholder="Énoncé de la question" className={`${input} flex-1`} />
                <button type="button" onClick={() => setQuestions((qs) => qs.filter((_, k) => k !== i))} className="text-xs text-red-600 hover:underline">Retirer</button>
              </div>
              {q.choices.map((c, j) => (
                <div key={j} className="flex items-center gap-2 pl-8">
                  <input
                    type="checkbox"
                    title="Bonne réponse"
                    checked={q.correct.includes(j)}
                    onChange={(e) => update(i, { correct: e.target.checked ? [...q.correct, j] : q.correct.filter((x) => x !== j) })}
                  />
                  <input value={c} onChange={(e) => update(i, { choices: q.choices.map((x, k) => (k === j ? e.target.value : x)) })} placeholder={`Réponse ${j + 1}`} className={`${input} flex-1`} />
                  {q.choices.length > 2 && (
                    <button type="button" className="text-xs text-slate-400 hover:text-red-600"
                      onClick={() => update(i, { choices: q.choices.filter((_, k) => k !== j), correct: q.correct.filter((x) => x !== j).map((x) => (x > j ? x - 1 : x)) })}>×</button>
                  )}
                </div>
              ))}
              {q.choices.length < 8 && (
                <button type="button" onClick={() => update(i, { choices: [...q.choices, ""] })} className="pl-8 text-xs text-brand-700 hover:underline">+ Ajouter une réponse</button>
              )}
            </fieldset>
          ))}
          <p className="text-xs text-slate-500">Cochez la ou les bonnes réponses. Une question est juste si toutes les bonnes réponses, et elles seules, sont cochées.</p>
          <button type="button" onClick={() => setQuestions((qs) => [...qs, { text: "", choices: ["", ""], correct: [0] }])} className="text-sm text-brand-700 hover:underline">+ Ajouter une question</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>Enregistrer</button>
        <Msg state={state} />
      </div>
    </form>
  );
}

export function LinkCourseForm({ action, courses }: { action: Action; courses: Opt[] }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Parcours e-learning
        <select name="courseId" className={input}>
          <option value="">—</option>
          {courses.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </label>
      <button disabled={pending} className={button}>Rattacher</button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
