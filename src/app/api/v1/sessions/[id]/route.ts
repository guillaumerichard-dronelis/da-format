import { db } from "@/lib/db";
import { ApiError, handler, json } from "@/lib/api";
import { session, sessionSelect } from "@/lib/api-serializers";

export const GET = handler<{ id: string }>(async ({ orgId, params }) => {
  const row = await db.session.findFirst({ where: { id: params.id, organizationId: orgId }, select: sessionSelect });
  if (!row) throw new ApiError(404, "Session introuvable");
  return json(session(row));
});
