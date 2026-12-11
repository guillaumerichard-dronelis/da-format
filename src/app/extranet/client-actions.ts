"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentClient } from "@/lib/client-scope";
import { emit } from "@/lib/webhooks";

/** Le client accepte ou refuse un devis qui lui a été envoyé. */
export async function answerQuote(quoteId: string, accept: boolean): Promise<void> {
  const c = await currentClient();
  if (!c) throw new Error("Accès refusé");
  const quote = await db.quote.findFirst({ where: { id: quoteId, organizationId: c.organizationId, companyId: c.companyId, status: "SENT", invoiceId: null } });
  if (!quote) throw new Error("Devis introuvable ou déjà traité");
  await db.$transaction(async (tx) => {
    await tx.quote.update({ where: { id: quoteId }, data: { status: accept ? "ACCEPTED" : "REFUSED", acceptedAt: accept ? new Date() : null } });
    const opp = await tx.opportunity.findUnique({ where: { quoteId } });
    if (opp) {
      await tx.crmNote.create({ data: { opportunityId: opp.id, body: `Devis ${quote.number} ${accept ? "accepté" : "refusé"} en ligne par ${c.user.name}.`, authorName: "Extranet client" } });
      if (accept) await tx.opportunity.update({ where: { id: opp.id }, data: { stage: "WON" } });
    }
  });
  if (accept) emit(c.organizationId, "quote.accepted", { id: quoteId, number: quote.number, companyId: c.companyId, via: "extranet" });
  revalidatePath("/extranet");
}
