import { requireUser, STAFF_ROLES } from "./auth";

/** Organisme de l'utilisateur connecté (back-office : administrateurs et gestionnaires). */
export async function getCurrentOrganization() {
  const user = await requireUser(STAFF_ROLES);
  return user.organization;
}
