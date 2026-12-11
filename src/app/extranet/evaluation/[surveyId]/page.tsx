import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { SurveyForm } from "@/components/survey-form";
import { typeInfo, type Question } from "@/lib/surveys";
import { answerSurvey } from "../../actions";

export default async function AnswerSurveyPage({ params }: { params: Promise<{ surveyId: string }> }) {
  const { surveyId } = await params;
  const user = await requireUser(["LEARNER", "TRAINER"]);
  const survey = await db.survey.findFirst({
    where: {
      id: surveyId,
      session: {
        organizationId: user.organizationId,
        ...(user.role === "LEARNER"
          ? { enrollments: { some: { learnerId: user.learnerId ?? "-", status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } }
          : { trainers: { some: { trainerId: user.trainerId ?? "-" } } }),
      },
    },
    include: { session: { include: { program: true } }, responses: { where: user.role === "LEARNER" ? { learnerId: user.learnerId } : { trainerId: user.trainerId } } },
  });
  if (!survey || typeInfo(survey.type).audience !== (user.role === "LEARNER" ? "learner" : "trainer")) notFound();

  return (
    <>
      <div>
        <Link href="/extranet" className="text-sm text-slate-500 hover:underline">← Retour</Link>
        <h1 className="text-2xl font-semibold">{survey.title}</h1>
        <p className="text-sm text-slate-500">{survey.session.program.title}</p>
      </div>
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        {survey.responses.length > 0 ? (
          <p className="text-brand-700">Vous avez déjà répondu à cette évaluation. Merci !</p>
        ) : !survey.isOpen ? (
          <p className="text-slate-500">Cette évaluation est fermée.</p>
        ) : (
          <SurveyForm questions={survey.questions as Question[]} action={answerSurvey.bind(null, survey.id)} />
        )}
      </section>
    </>
  );
}
