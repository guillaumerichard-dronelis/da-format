import { db } from "@/lib/db";
import { ApiError, handler, json } from "@/lib/api";
import { invoiceSelect } from "@/lib/api-serializers";
import { invoiceJson } from "../serialize";

export const GET = handler<{ id: string }>(async ({ orgId, params }) => {
  const row = await db.invoice.findFirst({ where: { id: params.id, organizationId: orgId }, select: invoiceSelect });
  if (!row) throw new ApiError(404, "Facture introuvable");
  const vatExempt = (await db.organization.findUniqueOrThrow({ where: { id: orgId } })).vatExempt;
  return json(invoiceJson(row, vatExempt));
});
