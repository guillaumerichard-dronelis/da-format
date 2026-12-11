import "server-only";
import { getCurrentUser } from "@/lib/auth";

/** Contact entreprise connecté (rôle CLIENT), ou null. Toutes les requêtes doivent filtrer sur companyId + organizationId. */
export async function currentClient() {
  const user = await getCurrentUser();
  if (!user || user.role !== "CLIENT" || !user.companyId) return null;
  return { user, companyId: user.companyId, organizationId: user.organizationId };
}
