import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json, page, pagination } from "@/lib/api";
import { learnerSelect } from "@/lib/api-serializers";

const schema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  jobTitle: z.string().trim().max(200).optional(),
  companyId: z.string().optional(),
});

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const q = new URL(req.url).searchParams;
  const email = q.get("email")?.trim();
  const rows = await db.learner.findMany({
    where: { organizationId: orgId, ...(email ? { email: { equals: email, mode: "insensitive" } } : {}), ...(q.get("companyId") ? { companyId: q.get("companyId")! } : {}) },
    orderBy: { id: "asc" }, select: learnerSelect, ...p,
  });
  return json(page(rows, limit));
});

export const POST = handler(async ({ req, orgId }) => {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) throw new ApiError(422, "Données invalides", parsed.error.flatten().fieldErrors);
  const d = parsed.data;
  if (d.companyId && !(await db.company.findFirst({ where: { id: d.companyId, organizationId: orgId } }))) throw new ApiError(422, "Entreprise introuvable");
  const row = await db.learner.create({ data: { ...d, organizationId: orgId }, select: learnerSelect });
  return json(row, 201);
});
