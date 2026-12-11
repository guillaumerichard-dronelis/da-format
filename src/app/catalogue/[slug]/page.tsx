import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { formatEuros, formatHours } from "@/lib/format";
import { formatRange, getCatalogOrg, upcomingSessions } from "@/lib/catalog";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const org = await getCatalogOrg((await params).slug);
  return { title: org ? `Formations – ${org.name}` : "Catalogue" };
}

export default async function CatalogPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string; theme?: string }> }) {
  const { slug } = await params;
  const { q = "", theme = "" } = await searchParams;
  const org = (await getCatalogOrg(slug))!;
  const [categories, programs, sessions] = await Promise.all([
    db.category.findMany({ where: { organizationId: org.id, programs: { some: { isPublished: true } } }, orderBy: { name: "asc" } }),
    db.program.findMany({
      where: {
        organizationId: org.id,
        isPublished: true,
        ...(theme ? { categoryId: theme } : {}),
        ...(q.trim() ? { OR: [{ title: { contains: q.trim(), mode: "insensitive" } }, { subtitle: { contains: q.trim(), mode: "insensitive" } }, { objectives: { contains: q.trim(), mode: "insensitive" } }] } : {}),
      },
      orderBy: { title: "asc" },
      select: { id: true, title: true, subtitle: true, durationHours: true, priceExclTax: true, certifying: true, category: { select: { name: true } } },
    }),
    upcomingSessions(org.id),
  ]);
  const input = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Nos formations</h1>
        {org.catalogIntro && <p className="mt-2 whitespace-pre-line text-slate-600">{org.catalogIntro}</p>}
      </div>
      <form className="flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Rechercher une formation" className={`${input} flex-1`} />
        {categories.length > 0 && (
          <select name="theme" defaultValue={theme} className={input}>
            <option value="">Tous les thèmes</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Filtrer</button>
      </form>
      {programs.length === 0 && <p className="text-slate-500">Aucune formation ne correspond à votre recherche.</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {programs.map((p) => {
          const next = sessions.find((s) => s.programId === p.id);
          return (
            <Link key={p.id} href={`/catalogue/${slug}/${p.id}`} className="flex flex-col rounded-lg border border-slate-200 bg-white p-5 hover:border-brand-300">
              {p.category && <span className="text-xs font-medium uppercase tracking-wide text-brand-700">{p.category.name}</span>}
              <span className="mt-1 text-lg font-semibold">{p.title}</span>
              {p.subtitle && <span className="text-sm text-slate-600">{p.subtitle}</span>}
              <span className="mt-3 text-sm text-slate-500">
                {formatHours(p.durationHours)}
                {p.priceExclTax !== null && ` · ${formatEuros(p.priceExclTax)} HT`}
                {p.certifying && " · Certifiante"}
              </span>
              <span className="mt-1 text-sm">{next ? `Prochaine session : ${formatRange(next.startDate, next.endDate)}` : "Sur demande (intra-entreprise)"}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
