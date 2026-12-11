import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate, formatEuros } from "@/lib/format";
import { stageOf } from "@/lib/crm";
import { NoteForm, OpportunityForm, QuoteButton, StageForm, TaskForm } from "../forms";
import { addNote, addTask, createQuoteFromOpportunity, deleteOpportunity, deleteTask, setStage, toggleTask, updateOpportunity } from "../actions";

const dateInput = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const opp = await db.opportunity.findFirst({
    where: { id, organizationId: org.id },
    include: {
      company: true,
      program: true,
      session: { select: { id: true, startDate: true, location: true } },
      quote: { select: { id: true, number: true, status: true } },
      tasks: { orderBy: [{ doneAt: { sort: "asc", nulls: "first" } }, { dueAt: { sort: "asc", nulls: "last" } }] },
      notes: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!opp) notFound();
  const [programs, companies] = await Promise.all([
    db.program.findMany({ where: { organizationId: org.id }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.company.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const stage = stageOf(opp.stage);
  const now = new Date();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/crm" className="text-sm text-slate-500 hover:underline">← CRM</Link>
          <h1 className="mt-1 text-2xl font-semibold">{opp.title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className={`rounded px-2 py-0.5 text-xs font-semibold ${stage.color}`}>{stage.label}</span>
            {opp.company && <Link href={`/entreprises/${opp.company.id}`} className="hover:underline">{opp.company.name}</Link>}
            {opp.amount !== null && <span>· {formatEuros(opp.amount)}</span>}
            <span>· créée le {formatDate(opp.createdAt)}</span>
            {opp.source && <span>· {opp.source}</span>}
            {opp.session && <Link href={`/sessions/${opp.session.id}`} className="hover:underline">· session du {formatDate(opp.session.startDate)}{opp.session.location ? ` (${opp.session.location})` : ""}</Link>}
          </div>
          {opp.stage === "LOST" && opp.lostReason && <p className="mt-1 text-sm text-red-700">Perdue : {opp.lostReason}</p>}
        </div>
        <form action={deleteOpportunity.bind(null, opp.id)}>
          <button className="text-sm text-red-600 hover:underline">Supprimer</button>
        </form>
      </div>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <StageForm action={setStage.bind(null, opp.id)} current={opp.stage} lostReason={opp.lostReason} />
        <div className="border-t border-slate-100 pt-3">
          {opp.quote ? (
            <p className="text-sm">
              Devis lié : <Link href={`/facturation/devis/${opp.quote.id}`} className="font-medium text-brand-700 hover:underline">{opp.quote.number}</Link>
            </p>
          ) : (
            <QuoteButton
              action={createQuoteFromOpportunity.bind(null, opp.id)}
              disabledReason={opp.companyId ? undefined : "Associez une entreprise pour établir un devis."}
            />
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Tâches de relance</h2>
          <TaskForm action={addTask.bind(null, opp.id)} />
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {opp.tasks.length === 0 && <li className="p-3 text-sm text-slate-500">Aucune tâche.</li>}
            {opp.tasks.map((t) => {
              const late = !t.doneAt && t.dueAt && t.dueAt < now;
              return (
                <li key={t.id} className="flex items-center gap-3 p-3 text-sm">
                  <form action={toggleTask.bind(null, t.id)}>
                    <button className={`h-5 w-5 rounded border ${t.doneAt ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-400"}`} aria-label={t.doneAt ? "Rouvrir" : "Terminer"}>
                      {t.doneAt ? "✓" : ""}
                    </button>
                  </form>
                  <span className={`flex-1 ${t.doneAt ? "text-slate-400 line-through" : ""}`}>{t.title}</span>
                  {t.dueAt && <span className={late ? "font-semibold text-red-700" : "text-slate-500"}>{formatDate(t.dueAt)}</span>}
                  <form action={deleteTask.bind(null, t.id)}>
                    <button className="text-xs text-slate-400 hover:text-red-600">Retirer</button>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Historique des échanges</h2>
          <NoteForm action={addNote.bind(null, opp.id)} />
          <ol className="space-y-3">
            {opp.message && (
              <li className="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm">
                <div className="text-xs text-slate-500">Demande initiale · {formatDate(opp.createdAt)}</div>
                <p className="mt-1 whitespace-pre-line">{opp.message}</p>
              </li>
            )}
            {opp.notes.map((n) => (
              <li key={n.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm">
                <div className="text-xs text-slate-500">{n.authorName ?? "—"} · {n.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "medium", timeStyle: "short" })}</div>
                <p className="mt-1 whitespace-pre-line">{n.body}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Informations</h2>
        <OpportunityForm
          action={updateOpportunity.bind(null, opp.id)}
          programs={programs.map((p) => ({ value: p.id, label: p.title }))}
          companies={companies.map((c) => ({ value: c.id, label: c.name }))}
          values={{
            title: opp.title, source: opp.source, companyId: opp.companyId, programId: opp.programId,
            contactName: opp.contactName, email: opp.email, phone: opp.phone, learnersCount: opp.learnersCount,
            amount: opp.amount?.toString() ?? null, expectedAt: dateInput(opp.expectedAt), message: opp.message,
          }}
          submitLabel="Enregistrer"
        />
      </section>
    </div>
  );
}
