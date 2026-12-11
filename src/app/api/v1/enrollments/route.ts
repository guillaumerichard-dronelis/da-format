import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json, page, pagination } from "@/lib/api";
import { enrollment, enrollmentSelect } from "@/lib/api-serializers";
import { enrollLearner } from "@/lib/enrollments";

const schema = z.object({
  sessionId: z.string().min(1),
  learnerId: z.string().min(1),
  funderId: z.string().optional(),
  fundedAmount: z.number().min(0).optional(),
});

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const q = new URL(req.url).searchParams;
  const rows = await db.enrollment.findMany({
    where: { session: { organizationId: orgId }, ...(q.get("sessionId") ? { sessionId: q.get("sessionId")! } : {}), ...(q.get("learnerId") ? { learnerId: q.get("learnerId")! } : {}) },
    orderBy: { id: "asc" }, select: enrollmentSelect, ...p,
  });
  const r = page(rows, limit);
  return json({ data: r.data.map(enrollment), nextCursor: r.nextCursor });
});

export const POST = handler(async ({ req, orgId }) => {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) throw new ApiError(422, "Données invalides", parsed.error.flatten().fieldErrors);
  const r = await enrollLearner(orgId, parsed.data.sessionId, parsed.data.learnerId, parsed.data);
  if (r.error !== undefined) throw new ApiError(r.error.includes("déjà") ? 409 : 422, r.error);
  const row = await db.enrollment.findUniqueOrThrow({ where: { id: r.enrollment.id }, select: enrollmentSelect });
  return json(enrollment(row), 201);
});
