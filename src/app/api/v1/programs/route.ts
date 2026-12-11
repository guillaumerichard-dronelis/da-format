import { db } from "@/lib/db";
import { handler, json, page, pagination } from "@/lib/api";
import { program, programSelect } from "@/lib/api-serializers";

export const GET = handler(async ({ req, orgId }) => {
  const { limit, ...p } = pagination(req);
  const published = new URL(req.url).searchParams.get("published");
  const rows = await db.program.findMany({
    where: { organizationId: orgId, ...(published === "true" ? { isPublished: true } : published === "false" ? { isPublished: false } : {}) },
    orderBy: { id: "asc" }, select: programSelect, ...p,
  });
  const r = page(rows, limit);
  return json({ data: r.data.map(program), nextCursor: r.nextCursor });
});
