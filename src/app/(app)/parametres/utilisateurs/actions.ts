"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, requireUser, validatePassword } from "@/lib/auth";

export type UserState = { error?: string; ok?: string };

const schema = z.object({
  name: z.string().trim().min(2, "Nom obligatoire"),
  email: z.string().trim().toLowerCase().email("Email invalide"),
  role: z.enum(["ADMIN", "MANAGER"]),
  password: z.string(),
});

export async function createUser(_: UserState, formData: FormData): Promise<UserState> {
  const admin = await requireUser(["ADMIN"]);
  const parsed = schema.safeParse(Object.fromEntries(["name", "email", "role", "password"].map((k) => [k, String(formData.get(k) ?? "")])));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const invalid = validatePassword(parsed.data.password);
  if (invalid) return { error: invalid };
  if (await db.user.findUnique({ where: { email: parsed.data.email } })) return { error: "Cet email est déjà utilisé" };
  await db.user.create({
    data: { organizationId: admin.organizationId, name: parsed.data.name, email: parsed.data.email, role: parsed.data.role, passwordHash: await hashPassword(parsed.data.password) },
  });
  revalidatePath("/parametres/utilisateurs");
  return { ok: `Compte créé. Transmettez le mot de passe provisoire à ${parsed.data.name} : il pourra le changer depuis « Mon compte ».` };
}

export async function toggleUser(id: string) {
  const admin = await requireUser(["ADMIN"]);
  if (id === admin.id) return;
  const user = await db.user.findFirst({ where: { id, organizationId: admin.organizationId } });
  if (!user) return;
  await db.$transaction([
    db.user.update({ where: { id }, data: { isActive: !user.isActive } }),
    ...(user.isActive ? [db.authSession.deleteMany({ where: { userId: id } })] : []),
  ]);
  revalidatePath("/parametres/utilisateurs");
}
