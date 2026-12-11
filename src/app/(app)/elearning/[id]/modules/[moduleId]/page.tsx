import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { kindLabel, parseQuestions } from "@/lib/elearning";
import { ModuleForm } from "../../../forms";
import { deleteModule, updateModule } from "../../../actions";

export default async function ModulePage({ params }: { params: Promise<{ id: string; moduleId: string }> }) {
  const { id, moduleId } = await params;
  const org = await getCurrentOrganization();
  const mod = await db.courseModule.findFirst({ where: { id: moduleId, courseId: id, course: { organizationId: org.id } }, include: { course: true } });
  if (!mod) notFound();
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <Link href={`/elearning/${id}`} className="text-sm text-slate-500 hover:underline">← {mod.course.title}</Link>
          <h1 className="mt-1 text-2xl font-semibold">{mod.title}</h1>
          <p className="text-sm text-slate-500">{kindLabel(mod.kind)}</p>
        </div>
        <form action={deleteModule.bind(null, mod.id)}><button className="text-sm text-red-600 hover:underline">Supprimer le module</button></form>
      </div>
      <ModuleForm
        action={updateModule.bind(null, mod.id)}
        kind={mod.kind}
        values={{ title: mod.title, content: mod.content, url: mod.url, passScore: mod.passScore, questions: parseQuestions(mod.questions) }}
      />
    </div>
  );
}
