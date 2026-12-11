import { getCurrentOrganization } from "@/lib/org";
import { invoicePdfResponse } from "@/lib/pdf/billing-render";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  return invoicePdfResponse({ id, organizationId: org.id });
}
