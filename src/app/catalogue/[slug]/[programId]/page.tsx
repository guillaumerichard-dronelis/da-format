import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { formatEuros, formatHours } from "@/lib/format";
import { formatRange, getCatalogOrg, upcomingSessions } from "@/lib/catalog";
import { requestEnrollment } from "../../actions";
import { RequestForm } from "./request-form";

async function load(slug: string, programId: string) {
  const org = await getCatalogOrg(slug);
  if (!org) return null;
  const program = await db.program.findFirst({ where: { id: programId, organizationId: org.id, isPublished: true }, include: { category: true } });
  return program ? { org, program } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; programId: string }> }): Promise<Metadata> {
  const { slug, programId } = await params;
  const r = await load(slug, programId);
  return { title: r ? `${r.program.title} – ${r.org.name}` : "Formation", description: r?.program.subtitle ?? undefined };
}

export default async function CatalogProgramPage({ params, searchParams }: { params: Promise<{ slug: string; programId: string }>; searchParams: Promise<{ session?: string }> }) {
  const { slug, programId } = await params;
  const { session } = await searchParams;
  const r = await load(slug, programId);
  if (!r) notFound();
  const { org, program: p } = r;
  const sessions = await upcomingSessions(org.id, p.id);
  const blocks: [string, string | null][] = [
    ["Objectifs", p.objectives],
    ["Public visé", p.targetAudience],
    ["Prérequis", p.prerequisites],
    ["Programme", p.content],
    ["Méthodes pédagogiques", p.teachingMethods],
    ["Modalités d'évaluation", p.evaluationMethods],
    ["Accessibilité aux personnes en situation de handicap", p.accessibility],
    ["Délai d'accès", p.accessDelay],
  ];
  return (
    <div className="space-y-8">
      <div>
        <Link href={`/catalogue/${slug}`} className="text-sm text-slate-500 hover:underline">← Toutes les formations</Link>
        {p.category && <div className="mt-3 text-xs font-medium uppercase tracking-wide text-brand-700">{p.category.name}</div>}
        <h1 className="mt-1 text-3xl font-semibold">{p.title}</h1>
        {p.subtitle && <p className="mt-1 text-lg text-slate-600">{p.subtitle}</p>}
        <p className="mt-3 text-sm text-slate-600">
          Durée : {formatHours(p.durationHours)}
          {p.durationDays !== null && ` (${Number(p.durationDays).toLocaleString("fr-FR")} j)`}
          {p.priceExclTax !== null && ` · Tarif : ${formatEuros(p.priceExclTax)} HT par participant`}
          {p.certifying && " · Formation certifiante"}
          {p.reference && ` · Réf. ${p.reference}`}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {blocks.filter(([, v]) => v).map(([t, v]) => (
            <section key={t}>
              <h2 className="text-lg font-semibold">{t}</h2>
              <p className="mt-1 whitespace-pre-line text-slate-700">{v}</p>
            </section>
          ))}
        </div>
        <aside className="space-y-3">
          <h2 className="text-lg font-semibold">Prochaines sessions</h2>
          {sessions.length === 0 && <p className="text-sm text-slate-500">Pas de session programmée. Contactez-nous pour une session sur mesure.</p>}
          {sessions.map((s) => (
            <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
              <div className="font-medium">{formatRange(s.startDate, s.endDate)}</div>
              <div className="text-slate-500">{s.isRemote ? "À distance" : s.location ?? "Lieu à préciser"}</div>
              <div className={s.seatsLeft === 0 ? "text-amber-700" : "text-slate-500"}>
                {s.seatsLeft === null ? "Places disponibles" : s.seatsLeft === 0 ? "Complet : liste d'attente" : `${s.seatsLeft} place(s) restante(s)`}
              </div>
            </div>
          ))}
        </aside>
      </div>

      <section className="space-y-3" id="demande">
        <h2 className="text-xl font-semibold">Demande d&apos;inscription ou d&apos;information</h2>
        <RequestForm
          action={requestEnrollment.bind(null, slug, p.id)}
          defaultSession={sessions.some((s) => s.id === session) ? session : undefined}
          sessions={sessions.map((s) => ({ value: s.id, label: `${formatRange(s.startDate, s.endDate)}${s.isRemote ? " – à distance" : s.location ? ` – ${s.location}` : ""}${s.seatsLeft === 0 ? " (liste d'attente)" : ""}` }))}
        />
      </section>
    </div>
  );
}
