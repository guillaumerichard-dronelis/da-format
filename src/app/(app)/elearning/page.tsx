import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatHours } from "@/lib/format";

export default async function ElearningPage() {
  const org = await getCurrentOrganization();
  const courses = await db.course.findMany({
    where: { organizationId: org.id },
    orderBy: { title: "asc" },
    include: { program: { select: { title: true } }, _count: { select: { modules: true, sessions: true } } },
  });
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">E-learning</h1>
          <p className="text-sm text-slate-500">Parcours en ligne (chapitres, vidéos, ressources, quiz) accessibles aux stagiaires des sessions rattachées.</p>
        </div>
        <Link href="/elearning/nouveau" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Nouveau parcours</Link>
      </div>
      {courses.length === 0 ? (
        <p className="text-sm text-slate-500">Aucun parcours pour le moment.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="px-4 py-2 font-normal">Parcours</th><th className="font-normal">Formation</th><th className="font-normal">Modules</th><th className="font-normal">Durée</th><th className="font-normal">Sessions</th></tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="px-4 py-2"><Link href={`/elearning/${c.id}`} className="font-medium text-brand-700 hover:underline">{c.title}</Link></td>
                  <td>{c.program?.title ?? "—"}</td>
                  <td>{c._count.modules}</td>
                  <td>{formatHours(c.estimatedHours)}</td>
                  <td>{c._count.sessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
