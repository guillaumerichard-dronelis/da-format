"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { newApiKey } from "@/lib/api";
import { WEBHOOK_EVENTS, checkWebhookUrl, deliver, newSecret } from "@/lib/webhooks";

export type ApiState = { error?: string; secret?: string; message?: string };

const admin = () => requireUser(["ADMIN"]);
const refresh = () => revalidatePath("/parametres/api");

export async function createApiKey(_: ApiState, f: FormData): Promise<ApiState> {
  const user = await admin();
  const name = String(f.get("name") ?? "").trim().slice(0, 100);
  if (!name) return { error: "Donnez un nom à la clé (ex. : site web)" };
  const { key, prefix, keyHash } = newApiKey();
  await db.apiKey.create({ data: { organizationId: user.organizationId, name, prefix, keyHash } });
  refresh();
  return { secret: key, message: "Copiez cette clé maintenant : elle ne sera plus affichée." };
}

export async function revokeApiKey(id: string): Promise<void> {
  const user = await admin();
  await db.apiKey.updateMany({ where: { id, organizationId: user.organizationId, revokedAt: null }, data: { revokedAt: new Date() } });
  refresh();
}

export async function createWebhook(_: ApiState, f: FormData): Promise<ApiState> {
  const user = await admin();
  const url = String(f.get("url") ?? "").trim().slice(0, 2000);
  const events = f.getAll("events").map(String).filter((e) => WEBHOOK_EVENTS.some((w) => w.value === e));
  if (events.length === 0) return { error: "Choisissez au moins un événement" };
  const bad = await checkWebhookUrl(url);
  if (bad) return { error: bad };
  if ((await db.webhook.count({ where: { organizationId: user.organizationId } })) >= 10) return { error: "10 webhooks au maximum" };
  const secret = newSecret();
  await db.webhook.create({ data: { organizationId: user.organizationId, url, events, secret } });
  refresh();
  return { secret, message: "Secret de signature : conservez-le pour vérifier l'en-tête X-DAF-Signature." };
}

export async function deleteWebhook(id: string): Promise<void> {
  const user = await admin();
  await db.webhook.deleteMany({ where: { id, organizationId: user.organizationId } });
  refresh();
}

export async function toggleWebhook(id: string): Promise<void> {
  const user = await admin();
  const hook = await db.webhook.findFirst({ where: { id, organizationId: user.organizationId } });
  if (hook) await db.webhook.update({ where: { id }, data: { isActive: !hook.isActive } });
  refresh();
}

export async function testWebhook(id: string): Promise<void> {
  const user = await admin();
  const hook = await db.webhook.findFirst({ where: { id, organizationId: user.organizationId } });
  if (hook) await deliver(hook, "ping", { message: "Test d'envoi depuis DA-Format" });
  refresh();
}
