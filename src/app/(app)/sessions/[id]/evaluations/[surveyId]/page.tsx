import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { overallScore, stats, type Answers, type Question } from "@/lib/surveys";

export default async function SurveyResultsPage({ params }: { params: Promise<{ id: string; surveyId: string }> }) {
  const { id, surveyId } = await params;
  const org = await getCurrentOrganization();
  const survey = await db.survey.findFirst({
    where: { id: surveyId, sessionId: id, session: { organizationId: org.id } },
    include: { session: { include: { program: true } }, responses: { include: { learner: true, trainer: true }, orderBy: { submittedAt: "asc" } } },
  });
  if (!survey) notFound();
  const questions = survey.questions as Question[];
  const answers = survey.responses.map((r) => r.answers as Answers);
  const score = overallScore(questions, answers);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/sessions/${id}`} className="text-sm text-slate-500 hover:underline">← {survey.session.program.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{survey.title}</h1>
        <p className="text-sm text-slate-500">
          {survey.responses.length} réponse{survey.responses.length > 1 ? "s" : ""}
          {score !== null && ` · Note moyenne ${score.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} / 5`}
        </p>
      </div>
      {stats(questions, answers).map((st) => (
        <section key={st.q.id} className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-medium">{st.q.label}</h2>
          {st.kind === "scale" && (
            <div className="space-y-1 text-sm">
              <p>{st.average === null ? "Pas de réponse" : `Moyenne : ${st.average.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} / 5 (${st.count} réponses)`}</p>
              {st.distribution.map((n, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-4 text-right text-slate-500">{i + 1}</span>
                  <div className="h-3 rounded bg-brand-500" style={{ width: `${st.count ? (n / st.count) * 240 : 0}px` }} />
                  <span className="text-xs text-slate-500">{n}</span>
                </div>
              ))}
            </div>
          )}
          {st.kind === "counts" && (
            <ul className="text-sm">
              {Object.entries(st.counts).map(([k, v]) => <li key={k}><span className="capitalize">{k}</span> : {v} ({Math.round((v / st.count) * 100)} %)</li>)}
              {st.count === 0 && <li className="text-slate-500">Pas de réponse</li>}
            </ul>
          )}
          {st.kind === "text" && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {st.texts.map((t, i) => <li key={i}>{t}</li>)}
              {st.texts.length === 0 && <li className="list-none text-slate-500">Pas de réponse</li>}
            </ul>
          )}
        </section>
      ))}
      <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm">
        <h2 className="mb-2 font-medium">Répondants</h2>
        <ul>
          {survey.responses.map((r) => (
            <li key={r.id}>{r.learner ? `${r.learner.firstName} ${r.learner.lastName}` : r.trainer ? `${r.trainer.firstName} ${r.trainer.lastName} (formateur)` : "—"} · {formatDate(r.submittedAt)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
