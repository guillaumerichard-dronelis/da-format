import "server-only";
import type { Prisma } from "@prisma/client";

const n = (v: Prisma.Decimal | null | undefined) => (v === null || v === undefined ? null : Number(v));

export const programSelect = {
  id: true, reference: true, title: true, subtitle: true, objectives: true, prerequisites: true, targetAudience: true,
  durationHours: true, durationDays: true, priceExclTax: true, vatRate: true, isPublished: true, certifying: true, nsfCode: true,
  category: { select: { name: true } }, createdAt: true, updatedAt: true,
} satisfies Prisma.ProgramSelect;
export const program = (p: Prisma.ProgramGetPayload<{ select: typeof programSelect }>) => ({
  ...p, category: p.category?.name ?? null, durationHours: n(p.durationHours), durationDays: n(p.durationDays), priceExclTax: n(p.priceExclTax), vatRate: n(p.vatRate),
});

export const sessionSelect = {
  id: true, reference: true, programId: true, companyId: true, type: true, status: true, location: true, isRemote: true, maxLearners: true,
  priceExclTax: true, startDate: true, endDate: true, createdAt: true,
  program: { select: { title: true } },
  slots: { select: { id: true, startsAt: true, endsAt: true, isRemote: true }, orderBy: { startsAt: "asc" } },
  trainers: { select: { trainer: { select: { id: true, firstName: true, lastName: true } } } },
  _count: { select: { enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } } },
} satisfies Prisma.SessionSelect;
export const session = (s: Prisma.SessionGetPayload<{ select: typeof sessionSelect }>) => {
  const { _count, program: p, trainers, ...rest } = s;
  return { ...rest, programTitle: p.title, priceExclTax: n(s.priceExclTax), trainers: trainers.map((t) => t.trainer), enrolledCount: _count.enrollments };
};

// Les informations de handicap (données de santé) ne sont jamais exposées par l'API.
export const learnerSelect = { id: true, firstName: true, lastName: true, email: true, phone: true, jobTitle: true, companyId: true, createdAt: true } satisfies Prisma.LearnerSelect;
export const companySelect = { id: true, name: true, siret: true, address: true, postalCode: true, city: true, email: true, phone: true, contactName: true, createdAt: true } satisfies Prisma.CompanySelect;

export const enrollmentSelect = {
  id: true, sessionId: true, learnerId: true, companyId: true, funderId: true, status: true, priceExclTax: true, fundedAmount: true, invoiced: true, createdAt: true,
} satisfies Prisma.EnrollmentSelect;
export const enrollment = (e: Prisma.EnrollmentGetPayload<{ select: typeof enrollmentSelect }>) => ({ ...e, priceExclTax: n(e.priceExclTax), fundedAmount: n(e.fundedAmount) });

export const invoiceSelect = {
  id: true, number: true, status: true, isCreditNote: true, creditedInvoiceId: true, companyId: true, funderId: true, learnerId: true, sessionId: true,
  issuedAt: true, dueAt: true, notes: true, createdAt: true,
  lines: { select: { label: true, quantity: true, unitPrice: true, vatRate: true }, orderBy: { position: "asc" } },
  payments: { select: { id: true, amount: true, paidAt: true, method: true, reference: true }, orderBy: { paidAt: "asc" } },
} satisfies Prisma.InvoiceSelect;

export const opportunitySelect = {
  id: true, title: true, stage: true, source: true, companyId: true, programId: true, sessionId: true, contactName: true, email: true, phone: true,
  learnersCount: true, amount: true, expectedAt: true, message: true, lostReason: true, quoteId: true, createdAt: true, updatedAt: true,
} satisfies Prisma.OpportunitySelect;
export const opportunity = (o: Prisma.OpportunityGetPayload<{ select: typeof opportunitySelect }>) => ({ ...o, amount: n(o.amount) });
