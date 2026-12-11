import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatEuros, formatHours } from "@/lib/format";

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const org = await getCurrentOrganization();
  const programs = await db.program.findMany({
    where: {
      organizationId: org.id,
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { reference: { contains: q, mode: "insensitive" } }] } : {}),
    },
    include: { category: true, _count: { select: { sessions: true } } },
    orderBy: { title: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Formations</h1>
        <Link href="/formations/nouvelle" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          Nouvelle formation
        </Link>
      </div>
      <form className="max-w-sm">
        <input name="q" defaultValue={q} placeholder="Rechercher par intitulé ou référence" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
      </form>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Intitulé</th>
              <th className="px-4 py-3 font-medium">Catégorie</th>
              <th className="px-4 py-3 font-medium">Durée</th>
              <th className="px-4 py-3 font-medium">Tarif HT</th>
              <th className="px-4 py-3 font-medium">Sessions</th>
              <th className="px-4 py-3 font-medium">Catalogue</th>
            </tr>
          </thead>
          <tbody>
            {programs.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/formations/${p.id}`} className="font-medium text-brand-700 hover:underline">{p.title}</Link>
                  {p.reference && <div className="text-xs text-slate-500">{p.reference}</div>}
                </td>
                <td className="px-4 py-3">{p.category?.name ?? "—"}</td>
                <td className="px-4 py-3">{formatHours(p.durationHours)}</td>
                <td className="px-4 py-3">{formatEuros(p.priceExclTax)}</td>
                <td className="px-4 py-3">{p._count.sessions}</td>
                <td className="px-4 py-3">
                  {p.isPublished ? (
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">Publiée</span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Brouillon</span>
                  )}
                </td>
              </tr>
            ))}
            {programs.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">Aucune formation pour le moment.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
