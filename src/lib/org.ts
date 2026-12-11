import { db } from "./db";

/**
 * Organisme courant. Tant que l'authentification n'est pas branchée,
 * on prend le premier organisme (créé par le seed).
 */
export async function getCurrentOrganization() {
  const org = await db.organization.findFirst({ orderBy: { createdAt: "asc" } });
  if (!org) throw new Error("Aucun organisme : lancez `npm run db:seed`.");
  return org;
}
