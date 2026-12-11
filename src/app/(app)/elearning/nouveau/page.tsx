import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { CourseForm } from "../forms";
import { createCourse } from "../actions";

export default async function NewCoursePage() {
  const org = await getCurrentOrganization();
  const programs = await db.program.findMany({ where: { organizationId: org.id }, orderBy: { title: "asc" }, select: { id: true, title: true } });
  return (
    <div className="space-y-6">
      <div>
        <Link href="/elearning" className="text-sm text-slate-500 hover:underline">← E-learning</Link>
        <h1 className="mt-1 text-2xl font-semibold">Nouveau parcours</h1>
      </div>
      <CourseForm action={createCourse} programs={programs.map((p) => ({ value: p.id, label: p.title }))} submitLabel="Créer le parcours" />
    </div>
  );
}
