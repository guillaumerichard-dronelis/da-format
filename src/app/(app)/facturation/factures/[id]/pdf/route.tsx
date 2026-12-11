import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { BillingPdf, partyOf } from "@/lib/pdf/billing";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const inv = await db.invoice.findFirst({
    where: { id, organizationId: org.id },
    include: { company: true, funder: true, learner: true, lines: { orderBy: { position: "asc" } }, payments: { orderBy: { paidAt: "asc" } }, creditedInvoice: true },
  });
  if (!inv) return new Response("Facture introuvable", { status: 404 });
  const kind = inv.status === "DRAFT" ? "draft" : inv.isCreditNote ? "creditNote" : "invoice";
  const buffer = await renderToBuffer(
    <BillingPdf
      kind={kind}
      organization={org}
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
  return new Response(new Uint8Array(buffer), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${inv.number ?? "brouillon"}.pdf"` },
  });
}
