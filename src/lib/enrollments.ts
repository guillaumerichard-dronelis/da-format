import "server-only";
import { db } from "@/lib/db";
import { emit } from "@/lib/webhooks";

/** Inscrit un stagiaire à une session (liste d'attente automatique si la session est complète). */
export async function enrollLearner(orgId: string, sessionId: string, learnerId: string, opts: { funderId?: string | null; fundedAmount?: number | null } = {}) {
  const session = await db.session.findFirst({ where: { id: sessionId, organizationId: orgId } });
  if (!session) return { error: "Session introuvable" } as const;
  const learner = await db.learner.findFirst({ where: { id: learnerId, organizationId: orgId } });
  if (!learner) return { error: "Choisissez un stagiaire" } as const;
  const funderId = opts.funderId ?? null;
  if (funderId && !(await db.funder.findFirst({ where: { id: funderId, organizationId: orgId } }))) return { error: "Financeur introuvable" } as const;
  if (opts.fundedAmount !== undefined && opts.fundedAmount !== null && (Number.isNaN(opts.fundedAmount) || opts.fundedAmount < 0)) return { error: "Montant pris en charge invalide" } as const;
  if (await db.enrollment.findUnique({ where: { sessionId_learnerId: { sessionId, learnerId } } })) return { error: "Ce stagiaire est déjà inscrit" } as const;

  const active = await db.enrollment.count({ where: { sessionId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } });
  const full = session.maxLearners !== null && active >= session.maxLearners;
  const enrollment = await db.enrollment.create({
    data: {
      sessionId,
      learnerId,
      funderId,
      fundedAmount: funderId ? (opts.fundedAmount ?? null) : null,
      companyId: learner.companyId ?? session.companyId,
      priceExclTax: session.priceExclTax,
      status: full ? "WAITING_LIST" : "PRE_REGISTERED",
    },
  });
  emit(orgId, "enrollment.created", { id: enrollment.id, sessionId, learnerId, companyId: enrollment.companyId, status: enrollment.status });
  return { enrollment } as const;
}
