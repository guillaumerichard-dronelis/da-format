import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const WEBHOOK_EVENTS = [
  { value: "session.created", label: "Session créée" },
  { value: "enrollment.created", label: "Inscription créée" },
  { value: "opportunity.created", label: "Demande reçue (CRM, catalogue en ligne)" },
  { value: "quote.accepted", label: "Devis accepté" },
  { value: "invoice.issued", label: "Facture émise" },
  { value: "payment.received", label: "Paiement enregistré" },
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]["value"] | "ping";

export const newSecret = () => `whsec_${randomBytes(24).toString("base64url")}`;

function isPrivate(ip: string) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return isPrivate(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

/** Refuse les adresses non HTTPS et celles qui pointent vers le réseau interne (protection SSRF). */
export async function checkWebhookUrl(raw: string): Promise<string | null> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "Adresse invalide";
  }
  const allowPrivate = process.env.WEBHOOK_ALLOW_PRIVATE === "1";
  if (u.protocol !== "https:" && !(allowPrivate && u.protocol === "http:")) return "L'adresse doit commencer par https://";
  if (u.username || u.password) return "Adresse invalide";
  if (allowPrivate) return null;
  try {
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    if (ips.length === 0 || ips.some(isPrivate)) return "Cette adresse pointe vers un réseau privé";
  } catch {
    return "Nom de domaine introuvable";
  }
  return null;
}

export function sign(secret: string, timestamp: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}

export async function deliver(webhook: { id: string; url: string; secret: string }, event: WebhookEvent, data: unknown) {
  const payload = { event, createdAt: new Date().toISOString(), data } as Prisma.InputJsonValue;
  const delivery = await db.webhookDelivery.create({ data: { webhookId: webhook.id, event, payload } });
  const body = JSON.stringify({ id: delivery.id, ...(payload as object) });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const started = Date.now();
  let statusCode: number | null = null;
  let error: string | null = null;
  try {
    const bad = await checkWebhookUrl(webhook.url);
    if (bad) throw new Error(bad);
    const res = await fetch(webhook.url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "DA-Format-Webhooks/1.0",
        "X-DAF-Event": event,
        "X-DAF-Delivery": delivery.id,
        "X-DAF-Timestamp": timestamp,
        "X-DAF-Signature": sign(webhook.secret, timestamp, body),
      },
      body,
    });
    statusCode = res.status;
    if (!res.ok) error = `Réponse HTTP ${res.status}`;
  } catch (e) {
    error = e instanceof Error ? e.message.slice(0, 300) : "Erreur d'envoi";
  }
  await db.webhookDelivery.update({ where: { id: delivery.id }, data: { statusCode, error, durationMs: Date.now() - started } });
  return { statusCode, error };
}

/** Déclenche un événement : envoi en arrière-plan à chaque webhook abonné, sans bloquer l'action. */
export function emit(organizationId: string, event: WebhookEvent, data: unknown) {
  void (async () => {
    const hooks = await db.webhook.findMany({ where: { organizationId, isActive: true, events: { has: event } } });
    await Promise.allSettled(hooks.map((h) => deliver(h, event, data)));
  })().catch((e) => console.error("webhook", e));
}
