import { currentClient } from "@/lib/client-scope";
import { invoicePdfResponse } from "@/lib/pdf/billing-render";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await currentClient();
  if (!c) return new Response("Accès refusé", { status: 403 });
  const { id } = await params;
  return invoicePdfResponse({ id, organizationId: c.organizationId, companyId: c.companyId, funderId: null, status: { not: "DRAFT" } });
}
