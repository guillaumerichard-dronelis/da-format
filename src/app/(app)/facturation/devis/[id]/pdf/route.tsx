import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { BillingPdf, partyOf } from "@/lib/pdf/billing";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const q = await db.quote.findFirst({
    where: { id, organizationId: org.id },
    include: { company: true, learner: true, lines: { orderBy: { position: "asc" } } },
  });
  if (!q) return new Response("Devis introuvable", { status: 404 });
  const buffer = await renderToBuffer(
    <BillingPdf kind="quote" organization={org} number={q.number} issuedAt={q.issuedAt} validUntil={q.validUntil} client={partyOf(q)} lines={q.lines} notes={q.notes} />,
  );
  return new Response(new Uint8Array(buffer), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${q.number}.pdf"` },
  });
}
