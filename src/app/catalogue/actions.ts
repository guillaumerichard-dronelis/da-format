"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCatalogOrg, upcomingSessions } from "@/lib/catalog";
import { emit } from "@/lib/webhooks";

export type RequestState = { error?: string; ok?: boolean };

// Limite simple anti-abus : 5 demandes par heure et par adresse IP (mémoire du processus).
const hits = new Map<string, number[]>();
function tooMany(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= 5) return true;
  hits.set(key, [...recent, now]);
  return false;
}

const schema = z.object({
  contactName: z.string({ message: "Indiquez votre nom" }).trim().min(2, "Indiquez votre nom").max(200),
  companyName: z.string().trim().max(200).optional(),
  email: z.string({ message: "Indiquez votre e-mail" }).trim().email("E-mail invalide").max(200),
  phone: z.string().trim().max(50).optional(),
  learnersCount: z.coerce.number({ message: "Nombre de participants invalide" }).int("Nombre de participants invalide").min(1, "Nombre de participants invalide").max(500, "Nombre de participants invalide"),
  sessionId: z.string().optional(),
  message: z.string().trim().max(3000).optional(),
});

export async function requestEnrollment(slug: string, programId: string, _: RequestState, formData: FormData): Promise<RequestState> {
  // Champ piège invisible : un robot le remplit, un humain non. On répond « ok » sans rien enregistrer.
  if (String(formData.get("website") ?? "") !== "") return { ok: true };
  if (formData.get("consent") !== "on") return { error: "Merci d'accepter d'être recontacté au sujet de votre demande" };
  const raw = Object.fromEntries(
    ["contactName", "companyName", "email", "phone", "learnersCount", "sessionId", "message"].map((k) => [k, String(formData.get(k) ?? "").trim() || undefined]),
  );
  const parsed = schema.safeParse({ learnersCount: "1", ...raw });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const org = await getCatalogOrg(slug);
  if (!org) return { error: "Catalogue indisponible" };
  const program = await db.program.findFirst({ where: { id: programId, organizationId: org.id, isPublished: true } });
  if (!program) return { error: "Formation introuvable" };
  const session = d.sessionId ? (await upcomingSessions(org.id, program.id)).find((s) => s.id === d.sessionId) : undefined;
  if (d.sessionId && !session) return { error: "Cette session n'est plus disponible" };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? "local";
  if (tooMany(`${org.id}:${ip}`)) return { error: "Trop de demandes envoyées. Réessayez plus tard ou contactez-nous directement." };

  // Rattache l'entreprise si elle existe déjà (même nom, sans tenir compte de la casse).
  const company = d.companyName
    ? await db.company.findFirst({ where: { organizationId: org.id, name: { equals: d.companyName, mode: "insensitive" } }, select: { id: true } })
    : null;
  const unit = Number(session?.priceExclTax ?? program.priceExclTax ?? 0);
  const lines = [
    d.companyName && !company ? `Entreprise indiquée : ${d.companyName}` : null,
    session ? `Session souhaitée : ${session.startDate?.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}${session.location ? ` – ${session.location}` : ""}` : "Pas de session précise (demande d'information ou intra)",
    d.message ?? null,
  ].filter(Boolean);

  const opp = await db.opportunity.create({
    data: {
      organizationId: org.id,
      title: `${program.title} – ${d.companyName ?? d.contactName}`.slice(0, 200),
      stage: "LEAD",
      source: "Catalogue en ligne",
      companyId: company?.id ?? null,
      programId: program.id,
      sessionId: session?.id ?? null,
      contactName: d.contactName,
      email: d.email,
      phone: d.phone ?? null,
      learnersCount: d.learnersCount,
      amount: unit > 0 ? unit * d.learnersCount : null,
      message: lines.join("\n"),
      tasks: { create: { title: "Traiter la demande reçue via le catalogue", dueAt: new Date(Date.now() + 864e5) } },
    },
  });
  emit(org.id, "opportunity.created", { id: opp.id, source: opp.source, programId: opp.programId, sessionId: opp.sessionId, contactName: opp.contactName, email: opp.email, companyName: d.companyName ?? null, learnersCount: opp.learnersCount });
  return { ok: true };
}
