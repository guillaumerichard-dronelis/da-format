import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { paidAmount, totals } from "@/lib/billing";
import { formatEuros } from "@/lib/format";
import { attendedHours, plannedHours, loadSessionForDocuments } from "@/lib/pdf/data";
import { answerQuote } from "./client-actions";
import { date } from "./format";

const statusLabel: Record<string, string> = { SENT: "À régler", PARTIALLY_PAID: "Partiellement réglée", PAID: "Réglée", CANCELLED: "Annulée" };
const enrollmentLabel: Record<string, string> = { PRE_REGISTERED: "Pré-inscrit", CONFIRMED: "Confirmé" };
const btn = "rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50";

export async function ClientHome({ companyId }: { companyId: string | null }) {
  const user = await getCurrentUser();
  if (!companyId || !user) return <p>Votre compte n&apos;est rattaché à aucune entreprise.</p>;
  const orgId = user.organizationId;
  const vatExempt = user.organization.vatExempt;
  const [company, sessionIds, quotes, invoices] = await Promise.all([
    db.company.findFirst({ where: { id: companyId, organizationId: orgId } }),
    db.session.findMany({
      where: { organizationId: orgId, status: { not: "CANCELLED" }, enrollments: { some: { companyId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } },
      orderBy: { startDate: "desc" },
      select: { id: true },
    }),
    db.quote.findMany({ where: { organizationId: orgId, companyId, status: { in: ["SENT", "ACCEPTED"] } }, include: { lines: true }, orderBy: { issuedAt: "desc" } }),
    db.invoice.findMany({ where: { organizationId: orgId, companyId, funderId: null, status: { not: "DRAFT" } }, include: { lines: true, payments: true }, orderBy: { issuedAt: "desc" } }),
  ]);
  const sessions = (await Promise.all(sessionIds.map((s) => loadSessionForDocuments(s.id, orgId)))).filter((s) => s !== null);
  const now = new Date();
  const pendingQuotes = quotes.filter((q) => q.status === "SENT" && !q.invoiceId);
  const due = invoices.filter((i) => !i.isCreditNote && i.status !== "CANCELLED").reduce((s, i) => s + Math.max(0, totals(i.lines, vatExempt).ttc - paidAmount(i.payments)), 0);

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">{company?.name}</h1>
        <p className="text-sm text-slate-500">
          {sessions.length} formation(s) · {invoices.length} facture(s){due > 0 && ` · reste à régler : ${formatEuros(due)}`}
        </p>
      </div>

      {pendingQuotes.map((q) => (
        <section key={q.id} className="space-y-3 rounded-lg border-2 border-amber-400 bg-white p-5">
          <h2 className="font-semibold">Devis {q.number} en attente de votre réponse</h2>
          <p className="text-sm text-slate-600">
            Montant : {formatEuros(totals(q.lines, vatExempt).ttc)} TTC{q.validUntil && ` · valable jusqu'au ${date(q.validUntil)}`}
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={`/extranet/client/devis/${q.id}`} target="_blank" className={btn}>Consulter le devis</a>
            <form action={answerQuote.bind(null, q.id, true)}>
              <button className="rounded-md bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700">Accepter le devis</button>
            </form>
            <form action={answerQuote.bind(null, q.id, false)}>
              <button className="rounded-md px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">Refuser</button>
            </form>
          </div>
        </section>
      ))}

      <h2 className="text-xl font-semibold">Formations de vos collaborateurs</h2>
      {sessions.length === 0 && <p className="text-sm text-slate-500">Aucune inscription pour le moment.</p>}
      {sessions.map((s) => {
        const mine = s.enrollments.filter((e) => e.companyId === companyId);
        const started = s.slots.some((sl) => sl.startsAt <= now);
        const ended = s.endDate !== null && s.endDate < now;
        const planned = plannedHours(s);
        const doc = (d: string, label: string) => (
          <a href={`/extranet/client/session/${s.id}/${d}`} target="_blank" className={btn}>{label}</a>
        );
        return (
          <section key={s.id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h3 className="text-lg font-semibold">{s.program.title}</h3>
              <p className="text-sm text-slate-500">
                Du {date(s.startDate)} au {date(s.endDate)} · {s.isRemote ? "À distance" : s.location ?? "Lieu à préciser"}
                {s.trainers.length > 0 && ` · Formateur : ${s.trainers.map((t) => `${t.trainer.firstName} ${t.trainer.lastName}`).join(", ")}`}
              </p>
            </div>
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="py-1 font-normal">Stagiaire</th><th className="font-normal">Statut</th><th className="font-normal">Présence</th></tr>
              </thead>
              <tbody>
                {mine.map((e) => (
                  <tr key={e.id} className="border-t border-slate-100">
                    <td className="py-1.5">{e.learner.firstName} {e.learner.lastName}</td>
                    <td>{enrollmentLabel[e.status] ?? e.status}</td>
                    <td>{started ? `${attendedHours(s, e.learnerId).toLocaleString("fr-FR")} h / ${planned.toLocaleString("fr-FR")} h` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-wrap gap-2">
              {doc("programme", "Programme")}
              {doc("convention", "Convention")}
              {doc("convocation", "Convocations")}
              {started && doc("emargement", "Feuille d'émargement")}
              {ended && doc("certificat-realisation", "Certificats de réalisation")}
              {ended && doc("attestation", "Attestations de fin de formation")}
            </div>
          </section>
        );
      })}

      <h2 className="text-xl font-semibold">Factures</h2>
      {invoices.length === 0 ? (
        <p className="text-sm text-slate-500">Aucune facture.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="px-3 py-2 font-normal">Numéro</th><th className="font-normal">Date</th><th className="font-normal">Montant TTC</th><th className="font-normal">Statut</th><th /></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{i.isCreditNote ? `Avoir ${i.number}` : i.number}</td>
                  <td>{date(i.issuedAt)}</td>
                  <td>{formatEuros(totals(i.lines, vatExempt).ttc)}</td>
                  <td>{i.isCreditNote ? "—" : statusLabel[i.status] ?? i.status}</td>
                  <td className="pr-3 text-right"><a href={`/extranet/client/facture/${i.id}`} target="_blank" className="text-brand-700 hover:underline">PDF</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
