import { db } from "@/lib/db";
import { ApiError, handler, json } from "@/lib/api";
import { learnerSelect } from "@/lib/api-serializers";

export const GET = handler<{ id: string }>(async ({ orgId, params }) => {
  const row = await db.learner.findFirst({ where: { id: params.id, organizationId: orgId }, select: learnerSelect });
  if (!row) throw new ApiError(404, "Stagiaire introuvable");
  return json(row);
});
