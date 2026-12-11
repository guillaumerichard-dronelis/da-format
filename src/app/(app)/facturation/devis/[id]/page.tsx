import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { payerName, quoteStatuses } from "@/lib/billing";
import { Badge } from "../../badge";
import { LinesTable } from "../../lines-table";
import { LineForm } from "../../forms";
import { addQuoteLine, convertQuote, deleteQuote, deleteQuoteLine, saveNotes, setQuoteStatus } from "../../actions";

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const quote = await db.quote.findFirst({
    where: { id, organizationId: org.id },
    include: { company: true, learner: true, session: { include: { program: true } }, lines: { orderBy: { position: "asc" } }, invoice: true },
  });
  if (!quote) notFound();
  const draft = quote.status === "DRAFT";
  const btn = "rounded-md border border-slate-300 bg-white px-4 py-2 text-sm hover:bg-slate-50";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/facturation?onglet=devis" className="text-sm text-slate-500 hover:underline">← Devis</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">Devis {quote.number}</h1>
          <Badge list={quoteStatuses} value={quote.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Client : {payerName(quote)} · Établi le {formatDate(quote.issuedAt)} · Valable jusqu&apos;au {formatDate(quote.validUntil)}
          {quote.session && <> · Session : <Link className="underline" href={`/sessions/${quote.session.id}`}>{quote.session.program.title}</Link></>}
        </p>
        {quote.invoice && <p className="text-sm">Facturé : <Link className="text-brand-700 underline" href={`/facturation/factures/${quote.invoice.id}`}>{quote.invoice.number ?? "facture brouillon"}</Link></p>}
      </div>

      <div className="flex flex-wrap gap-3">
        <a href={`/facturation/devis/${quote.id}/pdf`} target="_blank" className={btn}>PDF</a>
        {!quote.invoiceId && (
          <>
            {draft && <form action={setQuoteStatus.bind(null, quote.id, "SENT")}><button className={btn}>Marquer comme envoyé</button></form>}
            {quote.status !== "ACCEPTED" && <form action={setQuoteStatus.bind(null, quote.id, "ACCEPTED")}><button className={btn}>Marquer comme accepté</button></form>}
            {quote.status !== "REFUSED" && !draft && <form action={setQuoteStatus.bind(null, quote.id, "REFUSED")}><button className={btn}>Marquer comme refusé</button></form>}
            {!draft && <form action={setQuoteStatus.bind(null, quote.id, "DRAFT")}><button className={btn}>Repasser en brouillon</button></form>}
            <form action={convertQuote.bind(null, quote.id)}><button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Transformer en facture</button></form>
            {draft && <form action={deleteQuote.bind(null, quote.id)}><button className="rounded-md px-4 py-2 text-sm text-red-600 hover:bg-red-50">Supprimer</button></form>}
          </>
        )}
      </div>

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <LinesTable lines={quote.lines} vatExempt={org.vatExempt} onDelete={draft ? (lineId) => deleteQuoteLine.bind(null, quote.id, lineId) : undefined} />
        {draft && <LineForm action={addQuoteLine.bind(null, quote.id)} vatExempt={org.vatExempt} />}
      </section>

      <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Conditions et commentaire</h2>
        <form action={saveNotes.bind(null, "quote", quote.id)} className="space-y-2">
          <textarea name="notes" defaultValue={quote.notes ?? ""} rows={3} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          <button className="text-sm text-brand-700 hover:underline">Enregistrer</button>
        </form>
      </section>
    </div>
  );
}
