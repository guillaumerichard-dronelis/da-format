import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { kindLabel, parseQuestions } from "@/lib/elearning";
import { AddModuleForm, CourseForm } from "../forms";
import { addModule, deleteCourse, moveModule, updateCourse } from "../actions";

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const course = await db.course.findFirst({
    where: { id, organizationId: org.id },
    include: {
      modules: { orderBy: [{ position: "asc" }, { id: "asc" }] },
      sessions: { include: { session: { include: { program: { select: { title: true } } } } } },
    },
  });
  if (!course) notFound();
  const programs = await db.program.findMany({ where: { organizationId: org.id }, orderBy: { title: "asc" }, select: { id: true, title: true } });
  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between">
        <div>
          <Link href="/elearning" className="text-sm text-slate-500 hover:underline">← E-learning</Link>
          <h1 className="mt-1 text-2xl font-semibold">{course.title}</h1>
        </div>
        <form action={deleteCourse.bind(null, course.id)}><button className="text-sm text-red-600 hover:underline">Supprimer le parcours</button></form>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Modules</h2>
        <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {course.modules.length === 0 && <li className="p-3 text-sm text-slate-500">Aucun module. Ajoutez un chapitre, une vidéo, une ressource ou un quiz.</li>}
          {course.modules.map((m, i) => (
            <li key={m.id} className="flex items-center gap-3 p-3 text-sm">
              <span className="w-6 text-slate-400">{i + 1}.</span>
              <Link href={`/elearning/${course.id}/modules/${m.id}`} className="flex-1 font-medium text-brand-700 hover:underline">{m.title}</Link>
              <span className="text-xs text-slate-500">
                {kindLabel(m.kind)}{m.kind === "QUIZ" && ` · ${parseQuestions(m.questions).length} question(s) · seuil ${m.passScore ?? 0} %`}
              </span>
              <form action={moveModule.bind(null, m.id, -1)}><button disabled={i === 0} className="px-1 text-slate-500 disabled:opacity-30" aria-label="Monter">↑</button></form>
              <form action={moveModule.bind(null, m.id, 1)}><button disabled={i === course.modules.length - 1} className="px-1 text-slate-500 disabled:opacity-30" aria-label="Descendre">↓</button></form>
            </li>
          ))}
        </ol>
        <AddModuleForm action={addModule.bind(null, course.id)} />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Sessions rattachées</h2>
        {course.sessions.length === 0 ? (
          <p className="text-sm text-slate-500">Rattachez ce parcours depuis la page d&apos;une session (section E-learning).</p>
        ) : (
          <ul className="list-inside list-disc text-sm">
            {course.sessions.map(({ session: s }) => (
              <li key={s.id}><Link href={`/sessions/${s.id}`} className="text-brand-700 hover:underline">{s.program.title} · {formatDate(s.startDate)}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Informations</h2>
        <CourseForm
          action={updateCourse.bind(null, course.id)}
          programs={programs.map((p) => ({ value: p.id, label: p.title }))}
          values={{ title: course.title, description: course.description, programId: course.programId, estimatedHours: course.estimatedHours?.toString() ?? null }}
          submitLabel="Enregistrer"
        />
      </section>
    </div>
  );
}
