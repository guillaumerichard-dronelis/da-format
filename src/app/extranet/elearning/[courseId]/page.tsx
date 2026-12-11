import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { kindLabel } from "@/lib/elearning";
import { learnerCourse } from "@/lib/learner-courses";

export default async function LearnerCoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUser(["LEARNER"]);
  if (!user.learnerId) notFound();
  const course = await learnerCourse(courseId, user.learnerId, user.organizationId);
  if (!course) notFound();
  const done = course.modules.filter((m) => m.progress[0]?.completedAt).length;
  const firstTodo = course.modules.find((m) => !m.progress[0]?.completedAt);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/extranet" className="text-sm text-slate-500 hover:underline">← Mes formations</Link>
        <h1 className="mt-1 text-2xl font-semibold">{course.title}</h1>
        {course.description && <p className="mt-1 whitespace-pre-line text-slate-600">{course.description}</p>}
        <p className="mt-2 text-sm text-slate-500">{done} module(s) terminé(s) sur {course.modules.length}</p>
      </div>
      {firstTodo && (
        <Link href={`/extranet/elearning/${course.id}/${firstTodo.id}`} className="inline-block rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          {done ? "Reprendre" : "Commencer"}
        </Link>
      )}
      <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
        {course.modules.map((m, i) => {
          const p = m.progress[0];
          return (
            <li key={m.id}>
              <Link href={`/extranet/elearning/${course.id}/${m.id}`} className="flex items-center gap-3 p-3 text-sm hover:bg-slate-50">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${p?.completedAt ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                  {p?.completedAt ? "✓" : i + 1}
                </span>
                <span className="flex-1 font-medium">{m.title}</span>
                <span className="text-xs text-slate-500">{kindLabel(m.kind)}{m.kind === "QUIZ" && p?.score !== null && p?.score !== undefined ? ` · ${p.score} %` : ""}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
