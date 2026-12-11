import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseQuestions, videoEmbed } from "@/lib/elearning";
import { learnerCourse } from "@/lib/learner-courses";
import { completeModule, submitQuiz } from "../../actions";
import { Quiz } from "./quiz";

function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-800">
      {text.split(/\n{2,}/).map((block, i) =>
        block.startsWith("# ") ? (
          <h2 key={i} className="pt-2 text-lg font-semibold">{block.slice(2)}</h2>
        ) : (
          <p key={i} className="whitespace-pre-line">{block}</p>
        ),
      )}
    </div>
  );
}

export default async function LearnerModulePage({ params }: { params: Promise<{ courseId: string; moduleId: string }> }) {
  const { courseId, moduleId } = await params;
  const user = await requireUser(["LEARNER"]);
  if (!user.learnerId) notFound();
  const course = await learnerCourse(courseId, user.learnerId, user.organizationId);
  const index = course?.modules.findIndex((m) => m.id === moduleId) ?? -1;
  if (!course || index < 0) notFound();
  const mod = course.modules[index];
  const progress = mod.progress[0];
  // Première ouverture : trace d'accès (utile comme preuve de suivi à distance).
  if (!progress) await db.moduleProgress.create({ data: { moduleId, learnerId: user.learnerId } }).catch(() => null);
  const prev = course.modules[index - 1];
  const next = course.modules[index + 1];
  const video = mod.kind === "VIDEO" && mod.url ? videoEmbed(mod.url) : null;
  const questions = parseQuestions(mod.questions);

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/extranet/elearning/${course.id}`} className="text-sm text-slate-500 hover:underline">← {course.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{mod.title}</h1>
        <p className="text-sm text-slate-500">Module {index + 1} sur {course.modules.length}{progress?.completedAt && " · terminé"}</p>
      </div>

      {video?.type === "iframe" && (
        <div className="aspect-video overflow-hidden rounded-lg bg-black">
          <iframe src={video.src} className="h-full w-full" allow="fullscreen; picture-in-picture" allowFullScreen title={mod.title} />
        </div>
      )}
      {video?.type === "video" && <video src={video.src} controls className="w-full rounded-lg bg-black" />}
      {video?.type === "link" && <a href={video.src} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">Ouvrir la vidéo ↗</a>}
      {mod.kind === "LINK" && mod.url && (
        <a href={mod.url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-md border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50">Ouvrir la ressource ↗</a>
      )}
      {mod.content && <RichText text={mod.content} />}

      {mod.kind === "QUIZ" ? (
        <>
          {progress && progress.attempts > 0 && (
            <p className="text-sm text-slate-600">Meilleur score : {progress.score} % en {progress.attempts} tentative(s){progress.completedAt ? " · quiz réussi" : ""}.</p>
          )}
          <Quiz
            action={submitQuiz.bind(null, mod.id)}
            passScore={mod.passScore ?? 0}
            questions={questions.map((q) => ({ text: q.text, choices: q.choices, multiple: q.correct.length > 1 }))}
          />
        </>
      ) : (
        !progress?.completedAt && (
          <form action={completeModule.bind(null, mod.id)}>
            <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">J&apos;ai terminé ce module</button>
          </form>
        )
      )}

      <nav className="flex justify-between border-t border-slate-200 pt-4 text-sm">
        {prev ? <Link href={`/extranet/elearning/${course.id}/${prev.id}`} className="text-brand-700 hover:underline">← {prev.title}</Link> : <span />}
        {next ? <Link href={`/extranet/elearning/${course.id}/${next.id}`} className="text-brand-700 hover:underline">{next.title} →</Link> : <span />}
      </nav>
    </div>
  );
}
