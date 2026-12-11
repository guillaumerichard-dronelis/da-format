import { db } from "@/lib/db";
import { ApiError, handler, json } from "@/lib/api";
import { program, programSelect } from "@/lib/api-serializers";

export const GET = handler<{ id: string }>(async ({ orgId, params }) => {
  const row = await db.program.findFirst({ where: { id: params.id, organizationId: orgId }, select: programSelect });
  if (!row) throw new ApiError(404, "Formation introuvable");
  return json(program(row));
});
