import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { db } from "./db";

export const SESSION_COOKIE = "daf_session";
const SESSION_DAYS = 30;

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

export function validatePassword(password: string) {
  if (password.length < 10) return "Le mot de passe doit contenir au moins 10 caractères";
  return null;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.authSession.create({ data: { id: sha256(token), userId, expiresAt } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.authSession.deleteMany({ where: { id: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

/** Utilisateur connecté (ou null), mis en cache pour la durée de la requête. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.authSession.findUnique({ where: { id: sha256(token) }, include: { user: { include: { organization: true } } } });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  return session.user;
});

export const STAFF_ROLES: Role[] = ["ADMIN", "MANAGER"];
export const EXTRANET_ROLES: Role[] = ["LEARNER", "TRAINER", "CLIENT"];
export const homeFor = (role: Role) => (EXTRANET_ROLES.includes(role) ? "/extranet" : "/");

export async function requireUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  if (roles && !roles.includes(user.role)) redirect(EXTRANET_ROLES.includes(user.role) ? "/extranet" : "/connexion");
  return user;
}

export const roleLabels: Record<Role, string> = {
  ADMIN: "Administrateur",
  MANAGER: "Gestionnaire",
  TRAINER: "Formateur",
  LEARNER: "Stagiaire",
  CLIENT: "Client",
};
