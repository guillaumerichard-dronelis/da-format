import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, body, handler, json, page, pagination } from "@/lib/api";
import { opportunity, opportunitySelect } from "@/lib/api-serializers";
import { emit } from "@/lib/webhooks";

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  source: z.string().trim().max(100).optional(),
  companyId: z.string().optional(),
  programId: z.string().optional(),
  contactName: z.string().trim().max(200).optional(),
  email: z.string().trim().email().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  learnersCount: z.number().int().min(1).max(10000).optional(),
  amount: z.number().min(0).max(10_000_000).optional(),
  message: z.string().trim().max(5000).optional(),
});

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const rows = await db.opportunity.findMany({ where: { organizationId: orgId }, orderBy: { id: "asc" }, select: opportunitySelect, ...p });
  const r = page(rows, limit);
  return json({ data: r.data.map(opportunity), nextCursor: r.nextCursor });
});

/** Création d'une opportunité depuis un outil externe (site web, formulaire, autre CRM). */
export const POST = handler(async ({ req, orgId }) => {
  const parsed = schema.safeParse(await body(req));
  if (!parsed.success) throw new ApiError(422, "Données invalides", parsed.error.flatten().fieldErrors);
  const d = parsed.data;
  if (d.companyId && !(await db.company.findFirst({ where: { id: d.companyId, organizationId: orgId } }))) throw new ApiError(422, "Entreprise introuvable");
  if (d.programId && !(await db.program.findFirst({ where: { id: d.programId, organizationId: orgId } }))) throw new ApiError(422, "Formation introuvable");
  const row = await db.opportunity.create({
    data: { ...d, source: d.source ?? "API", organizationId: orgId, tasks: { create: { title: "Traiter la demande reçue par l'API", dueAt: new Date(Date.now() + 864e5) } } },
    select: opportunitySelect,
  });
  emit(orgId, "opportunity.created", { id: row.id, source: row.source, title: row.title, companyId: row.companyId, programId: row.programId });
  return json(opportunity(row), 201);
});
