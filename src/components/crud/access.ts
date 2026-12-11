"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, validatePassword } from "@/lib/auth";
import { entities } from "@/lib/entities";
import { getCurrentOrganization } from "@/lib/org";

export type AccessState = { error?: string; ok?: string };

type AccessKind = "learner" | "trainer" | "company";

const linkOf = (kind: AccessKind, id: string) =>
  kind === "learner" ? { learnerId: id } : kind === "trainer" ? { trainerId: id } : { companyId: id, role: "CLIENT" as const };

async function personOf(kind: AccessKind, id: string, orgId: string) {
  if (kind === "company") {
    const c = await db.company.findFirst({ where: { id, organizationId: orgId } });
    return c && { email: c.email, name: c.contactName ? `${c.contactName} (${c.name})` : c.name };
  }
  const p =
    kind === "learner"
      ? await db.learner.findFirst({ where: { id, organizationId: orgId } })
      : await db.trainer.findFirst({ where: { id, organizationId: orgId } });
  return p && { email: p.email, name: `${p.firstName} ${p.lastName}` };
}

/** Crée (ou réinitialise) l'accès extranet d'un stagiaire, d'un formateur ou d'une entreprise cliente. */
export async function grantExtranetAccess(kind: AccessKind, id: string, _: AccessState, formData: FormData): Promise<AccessState> {
  const org = await getCurrentOrganization();
  const person = await personOf(kind, id, org.id);
  if (!person) return { error: "Fiche introuvable" };
  if (!person.email) return { error: "Renseignez d'abord l'email de la fiche" };
  const password = String(formData.get("password") ?? "");
  const invalid = validatePassword(password);
  if (invalid) return { error: invalid };
  const email = person.email.toLowerCase();
  const link = linkOf(kind, id);
  const existing = await db.user.findFirst({ where: { organizationId: org.id, ...link } });
  const other = await db.user.findUnique({ where: { email } });
  if (other && other.id !== existing?.id) return { error: "Un autre compte utilise déjà cet email" };

  const passwordHash = await hashPassword(password);
  if (existing) {
    await db.$transaction([
      db.user.update({ where: { id: existing.id }, data: { email, passwordHash, isActive: true } }),
      db.authSession.deleteMany({ where: { userId: existing.id } }),
    ]);
  } else {
    await db.user.create({
      data: { organizationId: org.id, email, name: person.name, role: kind === "learner" ? "LEARNER" : kind === "trainer" ? "TRAINER" : "CLIENT", passwordHash, ...link },
    });
  }
  revalidatePath(`${entities[kind].path}/${id}`);
  return { ok: `Accès ${existing ? "réinitialisé" : "créé"} : identifiant ${email}. Transmettez le mot de passe à la personne.` };
}

export async function revokeExtranetAccess(kind: AccessKind, id: string) {
  const org = await getCurrentOrganization();
  const user = await db.user.findFirst({ where: { organizationId: org.id, ...linkOf(kind, id) } });
  if (!user) return;
  await db.$transaction([db.user.update({ where: { id: user.id }, data: { isActive: false } }), db.authSession.deleteMany({ where: { userId: user.id } })]);
  revalidatePath(`${entities[kind].path}/${id}`);
}
