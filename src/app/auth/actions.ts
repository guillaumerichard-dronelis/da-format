"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, requireUser, validatePassword, verifyPassword } from "@/lib/auth";

export type AuthState = { error?: string; ok?: boolean };

// Limitation simple des tentatives par email (mémoire du processus).
const attempts = new Map<string, { count: number; until: number }>();

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const a = attempts.get(email);
  if (a && a.count >= 5 && a.until > Date.now()) return { error: "Trop de tentatives. Réessayez dans quelques minutes." };

  const user = await db.user.findUnique({ where: { email } });
  const ok = user?.passwordHash && user.isActive ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !ok) {
    const prev = a && a.until > Date.now() ? a.count : 0;
    attempts.set(email, { count: prev + 1, until: Date.now() + 10 * 60_000 });
    return { error: "Email ou mot de passe incorrect" };
  }
  attempts.delete(email);
  await createSession(user.id);
  redirect(user.role === "TRAINER" || user.role === "LEARNER" ? "/extranet" : "/");
}

export async function logout() {
  await destroySession();
  redirect("/connexion");
}

export async function changePassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  if (!user.passwordHash || !(await verifyPassword(current, user.passwordHash))) return { error: "Mot de passe actuel incorrect" };
  const invalid = validatePassword(next);
  if (invalid) return { error: invalid };
  if (next !== String(formData.get("confirm") ?? "")) return { error: "Les deux mots de passe ne correspondent pas" };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  return { ok: true };
}
