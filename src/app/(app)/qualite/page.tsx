import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { criteria, indicators, scopeLabel } from "@/lib/qualiopi";
import { overallScore, type Answers, type Question } from "@/lib/surveys";
import { EvidenceForm } from "./evidence-form";
import { deleteEvidence } from "./actions";

type Auto = { ok: boolean; text: string; href?: string };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default async function QualityPage() {
  const org = await getCurrentOrganization();
  const since = new Date(Date.now() - 365 * 864e5);
  const [programs, sessions, evidences, learnersWithDisability, subcontractors] = await Promise.all([
    db.program.findMany({ where: { organizationId: org.id } }),
    db.session.findMany({
      where: { organizationId: org.id, status: { not: "CANCELLED" }, startDate: { gte: since } },
      include: {
        surveys: { include: { responses: true } },
        enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } },
      },
    }),
    db.qualityEvidence.findMany({ where: { organizationId: org.id }, orderBy: { createdAt: "desc" } }),
    db.learner.count({ where: { organizationId: org.id, disability: true } }),
    db.trainer.count({ where: { organizationId: org.id, isSubcontractor: true } }),
  ]);

  const published = programs.filter((p) => p.isPublished);
  const complete = published.filter((p) => p.objectives && p.prerequisites && p.targetAudience && p.accessDelay && p.accessibility && p.evaluationMethods && p.priceExclTax !== null);
  const withObjectives = programs.filter((p) => p.objectives);
  const learners = sessions.reduce((n, s) => n + s.enrollments.length, 0);
  const coverage = (type: string) => {
    const withSurvey = sessions.filter((s) => s.surveys.some((sv) => sv.type === type));
    const answers = withSurvey.reduce((n, s) => n + s.surveys.filter((sv) => sv.type === type).reduce((m, sv) => m + sv.responses.length, 0), 0);
    const expected = withSurvey.reduce((n, s) => n + s.enrollments.length, 0);
    return { sessions: withSurvey.length, answers, rate: pct(answers, expected) };
  };
  const hot = sessions.flatMap((s) => s.surveys.filter((sv) => sv.type === "HOT_SATISFACTION"));
  const hotScore = overallScore(hot[0] ? (hot[0].questions as Question[]) : [], hot.flatMap((sv) => sv.responses.map((r) => r.answers as Answers)));
  const pos = coverage("POSITIONING");
  const know = coverage("KNOWLEDGE");
  const hotC = coverage("HOT_SATISFACTION");
  const cold = coverage("COLD_SATISFACTION");
  const trainerBilan = sessions.filter((s) => s.surveys.some((sv) => sv.type === "TRAINER" && sv.responses.length > 0)).length;
  const n = sessions.length;

  const auto: Record<number, Auto> = {
    1: { ok: published.length > 0 && complete.length === published.length, text: `${complete.length} / ${published.length} formations publiées ont une fiche complète (objectifs, prérequis, public, délai d'accès, accessibilité, évaluation, tarif)`, href: "/formations" },
    2: { ok: hotScore !== null, text: hotScore === null ? "Aucune satisfaction à chaud recueillie sur 12 mois" : `Satisfaction moyenne ${hotScore.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} / 5, taux de réponse ${hotC.rate} %, ${learners} stagiaires sur 12 mois` },
    4: { ok: n > 0 && pos.sessions === n, text: `Questionnaire de positionnement sur ${pos.sessions} / ${n} sessions (12 mois)` },
    5: { ok: programs.length > 0 && withObjectives.length === programs.length, text: `${withObjectives.length} / ${programs.length} formations ont des objectifs pédagogiques renseignés`, href: "/formations" },
    8: { ok: n > 0 && pos.sessions === n, text: `Positionnement : ${pos.answers} réponses, taux ${pos.rate} %` },
    9: { ok: true, text: "Convocations générées avec planning, lieu, formateur, prérequis et contact handicap" },
    11: { ok: n > 0 && know.sessions === n, text: `Évaluation des acquis sur ${know.sessions} / ${n} sessions, taux de réponse ${know.rate} %` },
    12: { ok: true, text: "Émargement par demi-journée avec suivi des absences dans chaque session" },
    18: { ok: n > 0 && trainerBilan === n, text: `Bilan formateur recueilli sur ${trainerBilan} / ${n} sessions` },
    26: { ok: learnersWithDisability === 0 || evidences.some((e) => e.indicator === 26), text: `${learnersWithDisability} stagiaire(s) en situation de handicap déclarée ; ajoutez votre référent et votre réseau de partenaires en preuve` },
    27: { ok: subcontractors === 0 || evidences.some((e) => e.indicator === 27), text: `${subcontractors} formateur(s) sous-traitant(s) ; joignez les contrats de sous-traitance` },
    30: { ok: n > 0 && hotC.sessions === n, text: `Satisfaction à chaud sur ${hotC.sessions} / ${n} sessions (taux ${hotC.rate} %), à froid sur ${cold.sessions}` },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Qualité (Qualiopi)</h1>
        <p className="text-sm text-slate-500">
          Les indicateurs alimentés automatiquement portent sur les sessions des 12 derniers mois. Les autres indicateurs se prouvent par des documents, que vous pouvez référencer ici.
          Le <Link href="/bpf" className="underline">BPF</Link> est pré-rempli à partir des mêmes données.
        </p>
      </div>
      {criteria.map((c) => (
        <section key={c.n} className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-3 font-semibold">Critère {c.n} : {c.title}</h2>
          <ul className="space-y-3">
            {indicators.filter((i) => i.criterion === c.n).map((i) => {
              const a = auto[i.n];
              const ev = evidences.filter((e) => e.indicator === i.n);
              const done = a ? a.ok : ev.length > 0;
              return (
                <li key={i.n} className="flex gap-3 text-sm">
                  <span className={`mt-0.5 inline-flex h-6 w-8 shrink-0 items-center justify-center rounded text-xs font-semibold ${i.scope ? "bg-slate-100 text-slate-400" : done ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-700"}`}>{i.n}</span>
                  <div className="flex-1">
                    <div className="font-medium">
                      {i.title}
                      {i.scope && <span className="ml-2 text-xs font-normal text-slate-400">({scopeLabel[i.scope]})</span>}
                    </div>
                    {a && <div className={a.ok ? "text-brand-700" : "text-amber-700"}>{a.href ? <Link href={a.href} className="underline">{a.text}</Link> : a.text}</div>}
                    {ev.map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-slate-600">
                        <span>📎 {e.fileUrl ? <a href={e.fileUrl} target="_blank" rel="noreferrer" className="underline">{e.title}</a> : e.title}{e.note ? ` : ${e.note}` : ""}</span>
                        <form action={deleteEvidence.bind(null, e.id)}><button className="text-xs text-red-600 hover:underline">retirer</button></form>
                      </div>
                    ))}
                    {!a && ev.length === 0 && !i.scope && <div className="text-amber-700">Aucune preuve référencée</div>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-3 font-semibold">Référencer une preuve</h2>
        <EvidenceForm indicators={indicators} />
      </section>
    </div>
  );
}
