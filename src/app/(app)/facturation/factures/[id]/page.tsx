import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate, formatEuros } from "@/lib/format";
import { invoiceStatuses, paidAmount, payerName, paymentMethods, totals } from "@/lib/billing";
import { Badge } from "../../badge";
import { LinesTable } from "../../lines-table";
import { ActionButton, LineForm, PaymentForm } from "../../forms";
import {
  addInvoiceLine, addPayment, createCreditNote, deleteDraftInvoice, deleteInvoiceLine, deletePayment, issueInvoice, saveNotes,
} from "../../actions";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const invoice = await db.invoice.findFirst({
    where: { id, organizationId: org.id },
    include: {
      company: true, funder: true, learner: true, session: { include: { program: true } },
      lines: { orderBy: { position: "asc" } }, payments: { orderBy: { paidAt: "asc" } },
      creditedInvoice: true, creditNotes: true, quote: true,
    },
  });
  if (!invoice) notFound();
  const draft = invoice.status === "DRAFT";
  const t = totals(invoice.lines, org.vatExempt);
  const due = Math.round((t.ttc - paidAmount(invoice.payments)) * 100) / 100;
  const kind = invoice.isCreditNote ? "Avoir" : "Facture";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/facturation" className="text-sm text-slate-500 hover:underline">← Facturation</Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{kind} {invoice.number ?? "brouillon"}</h1>
          <Badge list={invoiceStatuses} value={invoice.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Client : {payerName(invoice)}
          {invoice.funder && (invoice.company || invoice.learner) ? ` (pour le compte de ${invoice.company?.name ?? `${invoice.learner!.firstName} ${invoice.learner!.lastName}`})` : ""}
          {invoice.session && <> · Session : <Link className="underline" href={`/sessions/${invoice.session.id}`}>{invoice.session.program.title}</Link></>}
          {invoice.issuedAt && ` · Émise le ${formatDate(invoice.issuedAt)}`}
          {invoice.dueAt && ` · Échéance ${formatDate(invoice.dueAt)}`}
        </p>
        {invoice.creditedInvoice && <p className="text-sm">Avoir sur la facture <Link className="text-brand-700 underline" href={`/facturation/factures/${invoice.creditedInvoice.id}`}>{invoice.creditedInvoice.number}</Link></p>}
        {invoice.creditNotes.map((c) => <p key={c.id} className="text-sm">Annulée par l&apos;avoir <Link className="text-brand-700 underline" href={`/facturation/factures/${c.id}`}>{c.number}</Link></p>)}
      </div>

      <div className="flex flex-wrap items-start gap-3">
        <a href={`/facturation/factures/${invoice.id}/pdf`} target="_blank" className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50">
          {draft ? "Aperçu PDF" : "Télécharger le PDF"}
        </a>
        {draft && <ActionButton action={issueInvoice.bind(null, invoice.id)} label="Émettre la facture" />}
        {draft && (
          <form action={deleteDraftInvoice.bind(null, invoice.id)}><button className="rounded-md px-4 py-2 text-sm text-red-600 hover:bg-red-50">Supprimer le brouillon</button></form>
        )}
        {!draft && !invoice.isCreditNote && invoice.status !== "CANCELLED" && (
          <form action={createCreditNote.bind(null, invoice.id)}><button className="rounded-md px-4 py-2 text-sm text-red-600 hover:bg-red-50">Annuler par un avoir</button></form>
        )}
      </div>
      {draft && <p className="text-sm text-slate-500">Le numéro définitif est attribué à l&apos;émission. Une facture émise ne peut plus être modifiée ni supprimée : elle s&apos;annule par un avoir.</p>}

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <LinesTable lines={invoice.lines} vatExempt={org.vatExempt} onDelete={draft ? (lineId) => deleteInvoiceLine.bind(null, invoice.id, lineId) : undefined} />
        {draft && <LineForm action={addInvoiceLine.bind(null, invoice.id)} vatExempt={org.vatExempt} />}
      </section>

      <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Commentaire</h2>
        {draft ? (
          <form action={saveNotes.bind(null, "invoice", invoice.id)} className="space-y-2">
            <textarea name="notes" defaultValue={invoice.notes ?? ""} rows={2} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Ex. : numéro de dossier OPCO, bon de commande…" />
            <button className="text-sm text-brand-700 hover:underline">Enregistrer le commentaire</button>
          </form>
        ) : (
          <p className="text-sm">{invoice.notes ?? "—"}</p>
        )}
      </section>

      {!invoice.isCreditNote && !draft && (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Paiements</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {invoice.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span>{formatDate(p.paidAt)} · {formatEuros(p.amount)} · {paymentMethods.find((m) => m.value === p.method)?.label}{p.reference ? ` · ${p.reference}` : ""}</span>
                <form action={deletePayment.bind(null, invoice.id, p.id)}><button className="text-xs text-red-600 hover:underline">Supprimer</button></form>
              </li>
            ))}
            {invoice.payments.length === 0 && <li className="py-2 text-slate-500">Aucun paiement enregistré.</li>}
          </ul>
          <p className="text-sm">Reste dû : <span className="font-semibold">{formatEuros(due)}</span></p>
          {invoice.status !== "CANCELLED" && due > 0 && <PaymentForm action={addPayment.bind(null, invoice.id)} defaultAmount={due.toFixed(2)} />}
        </section>
      )}
    </div>
  );
}
