import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { BillingPdf, partyOf } from "@/lib/pdf/billing";

const pdf = (buffer: Buffer, name: string) =>
  new Response(new Uint8Array(buffer), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}.pdf"` } });

/** PDF d'une facture ou d'un avoir. `where` doit inclure le filtre d'organisation (et de client le cas échéant). */
export async function invoicePdfResponse(where: Prisma.InvoiceWhereInput) {
  const inv = await db.invoice.findFirst({
    where,
    include: { organization: true, company: true, funder: true, learner: true, lines: { orderBy: { position: "asc" } }, payments: { orderBy: { paidAt: "asc" } }, creditedInvoice: true },
  });
  if (!inv) return new Response("Facture introuvable", { status: 404 });
  const kind = inv.status === "DRAFT" ? "draft" : inv.isCreditNote ? "creditNote" : "invoice";
  const buffer = await renderToBuffer(
    <BillingPdf
      kind={kind}
      organization={inv.organization}
      number={inv.number}
      issuedAt={inv.issuedAt}
      dueAt={inv.dueAt}
      client={partyOf(inv)}
      onBehalfOf={inv.funder ? (inv.company?.name ?? (inv.learner ? `${inv.learner.firstName} ${inv.learner.lastName}` : null)) : null}
      lines={inv.lines}
      notes={inv.notes}
      payments={inv.isCreditNote ? undefined : inv.payments}
      reference={inv.creditedInvoice ? `Avoir sur la facture ${inv.creditedInvoice.number}` : null}
    />,
  );
  return pdf(buffer, inv.number ?? "brouillon");
}

export async function quotePdfResponse(where: Prisma.QuoteWhereInput) {
  const q = await db.quote.findFirst({ where, include: { organization: true, company: true, learner: true, lines: { orderBy: { position: "asc" } } } });
  if (!q) return new Response("Devis introuvable", { status: 404 });
  const buffer = await renderToBuffer(
    <BillingPdf kind="quote" organization={q.organization} number={q.number} issuedAt={q.issuedAt} validUntil={q.validUntil} client={partyOf(q)} lines={q.lines} notes={q.notes} />,
  );
  return pdf(buffer, q.number);
}
