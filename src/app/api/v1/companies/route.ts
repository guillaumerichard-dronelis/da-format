import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json, page, pagination } from "@/lib/api";
import { companySelect } from "@/lib/api-serializers";

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  siret: z.string().trim().regex(/^\d{14}$/, "14 chiffres").optional(),
  address: z.string().trim().max(300).optional(),
  postalCode: z.string().trim().max(20).optional(),
  city: z.string().trim().max(100).optional(),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  contactName: z.string().trim().max(200).optional(),
});

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const siret = new URL(req.url).searchParams.get("siret")?.trim();
  const rows = await db.company.findMany({ where: { organizationId: orgId, ...(siret ? { siret } : {}) }, orderBy: { id: "asc" }, select: companySelect, ...p });
  return json(page(rows, limit));
});

export const POST = handler(async ({ req, orgId }) => {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) throw new ApiError(422, "Données invalides", parsed.error.flatten().fieldErrors);
  return json(await db.company.create({ data: { ...parsed.data, organizationId: orgId }, select: companySelect }), 201);
});
