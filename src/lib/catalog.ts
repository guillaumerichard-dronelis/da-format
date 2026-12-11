import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export const getCatalogOrg = cache(async (slug: string) =>
  db.organization.findFirst({
    where: { catalogSlug: slug.toLowerCase(), catalogEnabled: true },
    select: { id: true, name: true, city: true, email: true, phone: true, nda: true, catalogIntro: true, catalogSlug: true },
  }),
);

/** Sessions inter à venir et ouvertes aux inscriptions, avec les places restantes. */
export async function upcomingSessions(orgId: string, programId?: string) {
  const sessions = await db.session.findMany({
    where: {
      organizationId: orgId,
      type: "INTER",
      status: { in: ["PLANNED", "CONFIRMED"] },
      startDate: { gte: new Date() },
      program: { isPublished: true, ...(programId ? { id: programId } : {}) },
    },
    orderBy: { startDate: "asc" },
    select: {
      id: true, programId: true, startDate: true, endDate: true, location: true, isRemote: true, maxLearners: true, priceExclTax: true,
      _count: { select: { enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } } },
    },
  });
  return sessions.map((s) => ({ ...s, seatsLeft: s.maxLearners === null ? null : Math.max(0, s.maxLearners - s._count.enrollments) }));
}

export const formatRange = (a: Date | null, b: Date | null) => {
  const f = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" });
  if (!a) return "Dates à venir";
  return !b || f(a) === f(b) ? f(a) : `du ${f(a)} au ${f(b)}`;
};
