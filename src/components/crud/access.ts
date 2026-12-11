"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, validatePassword } from "@/lib/auth";
import { entities } from "@/lib/entities";
import { getCurrentOrganization } from "@/lib/org";

export type AccessState = { error?: string; ok?: string };

/** Crée (ou réinitialise) l'accès extranet d'un stagiaire ou d'un formateur. */
export async function grantExtranetAccess(kind: "learner" | "trainer", id: string, _: AccessState, formData: FormData): Promise<AccessState> {
  const org = await getCurrentOrganization();
  const person =
    kind === "learner"
      ? await db.learner.findFirst({ where: { id, organizationId: org.id } })
      : await db.trainer.findFirst({ where: { id, organizationId: org.id } });
  if (!person) return { error: "Fiche introuvable" };
  if (!person.email) return { error: "Renseignez d'abord l'email de la fiche" };
  const password = String(formData.get("password") ?? "");
  const invalid = validatePassword(password);
  if (invalid) return { error: invalid };
  const email = person.email.toLowerCase();
  const link = kind === "learner" ? { learnerId: id } : { trainerId: id };
  const existing = await db.user.findFirst({ where: link });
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
      data: { organizationId: org.id, email, name: `${person.firstName} ${person.lastName}`, role: kind === "learner" ? "LEARNER" : "TRAINER", passwordHash, ...link },
    });
  }
  revalidatePath(`${entities[kind].path}/${id}`);
  return { ok: `Accès ${existing ? "réinitialisé" : "créé"} : identifiant ${email}. Transmettez le mot de passe à la personne.` };
}

export async function revokeExtranetAccess(kind: "learner" | "trainer", id: string) {
  const org = await getCurrentOrganization();
  const user = await db.user.findFirst({ where: { organizationId: org.id, ...(kind === "learner" ? { learnerId: id } : { trainerId: id }) } });
  if (!user) return;
  await db.$transaction([db.user.update({ where: { id: user.id }, data: { isActive: false } }), db.authSession.deleteMany({ where: { userId: user.id } })]);
  revalidatePath(`${entities[kind].path}/${id}`);
}
