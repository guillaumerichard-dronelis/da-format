import { db } from "@/lib/db";
import { ApiError, handler, json, page, pagination } from "@/lib/api";
import { session, sessionSelect } from "@/lib/api-serializers";

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const q = new URL(req.url).searchParams;
  const from = q.get("from") ? new Date(q.get("from")!) : null;
  if (from && Number.isNaN(from.getTime())) throw new ApiError(400, "Paramètre from invalide (format AAAA-MM-JJ)");
  const rows = await db.session.findMany({
    where: { organizationId: orgId, ...(q.get("programId") ? { programId: q.get("programId")! } : {}), ...(from ? { startDate: { gte: from } } : {}) },
    orderBy: { id: "asc" }, select: sessionSelect, ...p,
  });
  const r = page(rows, limit);
  return json({ data: r.data.map(session), nextCursor: r.nextCursor });
});
