import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { OPEN_STAGES } from "@/lib/crm";

export default async function DashboardPage() {
  const org = await getCurrentOrganization();
  const where = { organizationId: org.id };
  const [programs, sessions, learners, companies] = await Promise.all([
    db.program.count({ where }),
    db.session.count({ where }),
    db.learner.count({ where }),
    db.company.count({ where }),
  ]);
  const soon = new Date(Date.now() + 7 * 864e5);
  const tasks = await db.crmTask.findMany({
    where: { doneAt: null, dueAt: { lte: soon }, opportunity: { organizationId: org.id, stage: { in: OPEN_STAGES } } },
    orderBy: { dueAt: "asc" },
    take: 10,
    include: { opportunity: { select: { id: true, title: true } } },
  });
  const now = new Date();
  const tiles = [
    { label: "Formations au catalogue", value: programs, href: "/formations" },
    { label: "Sessions", value: sessions, href: "/sessions" },
    { label: "Stagiaires", value: learners, href: "/stagiaires" },
    { label: "Entreprises clientes", value: companies, href: "/entreprises" },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Tableau de bord</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => {
          const body = (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="text-sm text-slate-500">{t.label}</div>
              <div className="mt-1 text-3xl font-semibold">{t.value}</div>
            </div>
          );
          return t.href ? <Link key={t.label} href={t.href}>{body}</Link> : <div key={t.label}>{body}</div>;
        })}
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Relances commerciales à 7 jours</h2>
        {tasks.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune relance prévue. <Link href="/crm" className="text-brand-700 hover:underline">Ouvrir le CRM</Link></p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <Link href={`/crm/${t.opportunity.id}`} className="hover:underline">
                  <span className="font-medium">{t.title}</span> <span className="text-slate-500">· {t.opportunity.title}</span>
                </Link>
                <span className={t.dueAt! < now ? "font-semibold text-red-700" : "text-slate-500"}>{formatDate(t.dueAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
