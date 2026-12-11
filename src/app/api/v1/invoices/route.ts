import { z } from "zod";
import { db } from "@/lib/db";
import { ApiError, handler, json, page, pagination } from "@/lib/api";
import { invoiceSelect } from "@/lib/api-serializers";
import { invoiceJson } from "./serialize";

const statuses = z.enum(["DRAFT", "SENT", "PARTIALLY_PAID", "PAID", "CANCELLED"]);

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const q = new URL(req.url).searchParams;
  const status = q.get("status") ? statuses.safeParse(q.get("status")) : null;
  if (status && !status.success) throw new ApiError(400, "Statut inconnu");
  const rows = await db.invoice.findMany({
    where: { organizationId: orgId, ...(status?.success ? { status: status.data } : {}), ...(q.get("companyId") ? { companyId: q.get("companyId")! } : {}) },
    orderBy: { id: "asc" }, select: invoiceSelect, ...p,
  });
  const vatExempt = (await db.organization.findUniqueOrThrow({ where: { id: orgId } })).vatExempt;
  const r = page(rows, limit);
  return json({ data: r.data.map((i) => invoiceJson(i, vatExempt)), nextCursor: r.nextCursor });
});
