import { db } from "@/lib/db";
import { ApiError, handler, json } from "@/lib/api";
import { companySelect } from "@/lib/api-serializers";

export const GET = handler<{ id: string }>(async ({ orgId, params }) => {
  const row = await db.company.findFirst({ where: { id: params.id, organizationId: orgId }, select: companySelect });
  if (!row) throw new ApiError(404, "Entreprise introuvable");
  return json(row);
});
