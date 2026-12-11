import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");
export function newApiKey() {
  const key = `daf_${randomBytes(24).toString("base64url")}`;
  return { key, prefix: key.slice(0, 10), keyHash: hashKey(key) };
}

const calls = new Map<string, number[]>();
const LIMIT = 120; // requêtes par minute et par clé

export class ApiError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

/** Authentifie la requête par « Authorization: Bearer daf_... » et renvoie l'organisation. */
export async function authenticate(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const m = header.match(/^Bearer\s+(daf_[A-Za-z0-9_-]+)$/);
  if (!m) throw new ApiError(401, "Clé d'API manquante ou mal formée (en-tête Authorization: Bearer <clé>)");
  const key = await db.apiKey.findUnique({ where: { keyHash: hashKey(m[1]) } });
  if (!key || key.revokedAt) throw new ApiError(401, "Clé d'API invalide ou révoquée");
  const now = Date.now();
  const recent = (calls.get(key.id) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= LIMIT) throw new ApiError(429, "Trop de requêtes : 120 par minute au maximum");
  calls.set(key.id, [...recent, now]);
  if (!key.lastUsedAt || now - key.lastUsedAt.getTime() > 60_000) await db.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });
  return key.organizationId;
}

/** Enveloppe un handler : authentification, erreurs JSON homogènes. */
export function handler<P>(fn: (ctx: { req: Request; orgId: string; params: P }) => Promise<Response>) {
  return async (req: Request, { params }: { params: Promise<P> }) => {
    try {
      const orgId = await authenticate(req);
      return await fn({ req, orgId, params: await params });
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message, ...(e.details ? { details: e.details } : {}) }, e.status);
      console.error("api", e);
      return json({ error: "Erreur interne" }, 500);
    }
  };
}

export function pagination(req: Request) {
  const u = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(u.searchParams.get("limit") ?? 50) || 50));
  const cursor = u.searchParams.get("cursor") || undefined;
  return { take: limit + 1, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), limit };
}

export function page<T extends { id: string }>(rows: T[], limit: number) {
  const more = rows.length > limit;
  const data = more ? rows.slice(0, limit) : rows;
  return { data, nextCursor: more ? data[data.length - 1].id : null };
}

export async function body(req: Request) {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Corps JSON invalide");
  }
}
