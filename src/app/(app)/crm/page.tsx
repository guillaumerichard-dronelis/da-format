import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate, formatEuros } from "@/lib/format";
import { stages, OPEN_STAGES } from "@/lib/crm";

export default async function CrmPage({ searchParams }: { searchParams: Promise<{ fermees?: string }> }) {
  const { fermees } = await searchParams;
  const showClosed = fermees === "1";
  const org = await getCurrentOrganization();
  const now = new Date();
  const opportunities = await db.opportunity.findMany({
    where: { organizationId: org.id, ...(showClosed ? {} : { OR: [{ stage: { in: OPEN_STAGES } }, { updatedAt: { gte: new Date(now.getTime() - 30 * 864e5) } }] }) },
    orderBy: [{ expectedAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    include: {
      company: { select: { name: true } },
      program: { select: { title: true } },
      tasks: { where: { doneAt: null }, orderBy: { dueAt: "asc" }, take: 1 },
    },
  });
  const open = opportunities.filter((o) => OPEN_STAGES.includes(o.stage));
  const pipeline = open.reduce((s, o) => s + Number(o.amount ?? 0), 0);
  const year = now.getFullYear();
  const wonThisYear = await db.opportunity.aggregate({
    where: { organizationId: org.id, stage: "WON", updatedAt: { gte: new Date(year, 0, 1) } },
    _sum: { amount: true },
    _count: true,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">CRM</h1>
          <p className="text-sm text-slate-500">
            {open.length} opportunité(s) en cours · pipeline {formatEuros(pipeline)} · gagné en {year} : {formatEuros(wonThisYear._sum.amount ?? 0)} ({wonThisYear._count})
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href={showClosed ? "/crm" : "/crm?fermees=1"} className="text-sm text-slate-600 hover:underline">
            {showClosed ? "Masquer les anciennes opportunités closes" : "Afficher toutes les opportunités closes"}
          </Link>
          <Link href="/crm/nouvelle" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            Nouvelle opportunité
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {stages.map((stage) => {
          const items = opportunities.filter((o) => o.stage === stage.value);
          const total = items.reduce((s, o) => s + Number(o.amount ?? 0), 0);
          return (
            <section key={stage.value} className="flex min-h-40 flex-col rounded-lg bg-slate-100/70 p-2">
              <header className="mb-2 flex items-center justify-between px-1">
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${stage.color}`}>{stage.label}</span>
                <span className="text-xs text-slate-500">{items.length} · {formatEuros(total)}</span>
              </header>
              <div className="flex flex-col gap-2">
                {items.map((o) => {
                  const next = o.tasks[0];
                  const late = next?.dueAt && next.dueAt < now;
                  return (
                    <Link key={o.id} href={`/crm/${o.id}`} className="rounded-md border border-slate-200 bg-white p-3 text-sm shadow-sm hover:border-brand-300">
                      <div className="font-medium">{o.title}</div>
                      <div className="text-xs text-slate-500">{o.company?.name ?? o.contactName ?? "—"}</div>
                      {o.program && <div className="mt-1 truncate text-xs text-slate-500">{o.program.title}</div>}
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-semibold">{o.amount !== null ? formatEuros(o.amount) : ""}</span>
                        {o.expectedAt && <span className="text-slate-500">{formatDate(o.expectedAt)}</span>}
                      </div>
                      {next && (
                        <div className={`mt-2 truncate rounded px-1.5 py-0.5 text-xs ${late ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-600"}`}>
                          {late ? "En retard : " : "À faire : "}{next.title}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
