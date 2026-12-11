import "server-only";


import { db } from "@/lib/db";

export async function loadSessionForDocuments(sessionId: string, organizationId: string) {
  return db.session.findFirst({
    where: { id: sessionId, organizationId },
    include: {
      organization: true,
      program: true,
      company: true,
      slots: { orderBy: { startsAt: "asc" }, include: { attendances: true } },
      trainers: { include: { trainer: true } },
      enrollments: {
        where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } },
        include: { learner: true, company: true, funder: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export type SessionDoc = NonNullable<Awaited<ReturnType<typeof loadSessionForDocuments>>>;
export type EnrollmentDoc = SessionDoc["enrollments"][number];

export const slotHours = (s: { startsAt: Date; endsAt: Date }) => (s.endsAt.getTime() - s.startsAt.getTime()) / 36e5;

export const plannedHours = (session: SessionDoc) => session.slots.reduce((h, s) => h + slotHours(s), 0);

/**
 * Heures réalisées par un stagiaire : somme des créneaux où il est marqué présent.
 * Si aucun émargement n'a encore été saisi pour la session, on retient les heures planifiées.
 */
export function attendedHours(session: SessionDoc, learnerId: string) {
  const hasAttendance = session.slots.some((s) => s.attendances.length > 0);
  if (!hasAttendance) return plannedHours(session);
  return session.slots.reduce(
    (h, s) => h + (s.attendances.some((a) => a.learnerId === learnerId && a.present) ? slotHours(s) : 0),
    0,
  );
}
