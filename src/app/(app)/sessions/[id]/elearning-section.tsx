import Link from "next/link";
import { db } from "@/lib/db";
import { LinkCourseForm } from "../../elearning/forms";
import { linkCourse, unlinkCourse } from "../../elearning/actions";

/** Parcours e-learning rattachés à la session et progression de chaque stagiaire. */
export async function SessionElearning({ sessionId, organizationId, learners }: { sessionId: string; organizationId: string; learners: { id: string; firstName: string; lastName: string }[] }) {
  const [links, courses] = await Promise.all([
    db.sessionCourse.findMany({
      where: { sessionId },
      include: { course: { include: { modules: { select: { id: true, kind: true }, orderBy: { position: "asc" } } } } },
    }),
    db.course.findMany({ where: { organizationId }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const moduleIds = links.flatMap((l) => l.course.modules.map((m) => m.id));
  const progress = moduleIds.length
    ? await db.moduleProgress.findMany({ where: { moduleId: { in: moduleIds }, learnerId: { in: learners.map((l) => l.id) } } })
    : [];
  const linked = new Set(links.map((l) => l.courseId));
  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">E-learning</h2>
      {links.length === 0 && <p className="text-sm text-slate-500">Aucun parcours rattaché. Les stagiaires inscrits verront les parcours rattachés dans leur extranet.</p>}
      {links.map(({ course }) => {
        const quizzes = course.modules.filter((m) => m.kind === "QUIZ").map((m) => m.id);
        return (
          <div key={course.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <Link href={`/elearning/${course.id}`} className="font-medium text-brand-700 hover:underline">{course.title}</Link>
              <form action={unlinkCourse.bind(null, sessionId, course.id)}><button className="text-xs text-red-600 hover:underline">Détacher</button></form>
            </div>
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="py-1 font-normal">Stagiaire</th><th className="font-normal">Progression</th><th className="font-normal">Quiz (meilleur score)</th></tr>
              </thead>
              <tbody>
                {learners.map((l) => {
                  const mine = progress.filter((p) => p.learnerId === l.id && course.modules.some((m) => m.id === p.moduleId));
                  const done = mine.filter((p) => p.completedAt).length;
                  const total = course.modules.length;
                  const scores = quizzes.map((q) => mine.find((p) => p.moduleId === q)?.score).filter((s) => s !== undefined && s !== null);
                  return (
                    <tr key={l.id} className="border-t border-slate-100">
                      <td className="py-1.5">{l.firstName} {l.lastName}</td>
                      <td>
                        <span className="inline-block h-2 w-24 overflow-hidden rounded bg-slate-100 align-middle">
                          <span className="block h-full bg-brand-500" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
                        </span>{" "}
                        {done}/{total}
                      </td>
                      <td>{scores.length ? scores.map((s) => `${s} %`).join(", ") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
      {courses.some((c) => !linked.has(c.id)) ? (
        <LinkCourseForm action={linkCourse.bind(null, sessionId)} courses={courses.filter((c) => !linked.has(c.id)).map((c) => ({ value: c.id, label: c.title }))} />
      ) : (
        courses.length === 0 && <p className="text-sm"><Link href="/elearning/nouveau" className="text-brand-700 hover:underline">Créer un parcours e-learning</Link></p>
      )}
    </section>
  );
}
