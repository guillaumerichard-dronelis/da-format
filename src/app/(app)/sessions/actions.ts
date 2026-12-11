"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";

export type SessionFormState = { errors?: Record<string, string[] | undefined>; error?: string };

const opt = z.string().trim().transform((v) => (v === "" ? null : v));
const optNum = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
  .refine((v) => v === null || !Number.isNaN(v), "Nombre invalide");

const sessionSchema = z.object({
  programId: z.string().min(1, "Choisissez une formation"),
  reference: opt,
  type: z.enum(["INTER", "INTRA"]),
  status: z.enum(["DRAFT", "PLANNED", "CONFIRMED", "IN_PROGRESS", "DONE", "CANCELLED"]),
  companyId: opt,
  location: opt,
  isRemote: z.string().optional().transform((v) => v === "on"),
  maxLearners: optNum,
  priceExclTax: optNum,
});

function read(formData: FormData) {
  const raw: Record<string, string | undefined> = {};
  for (const k of Object.keys(sessionSchema.shape)) raw[k] = (formData.get(k) as string | null) ?? (k === "isRemote" ? undefined : "");
  return sessionSchema.safeParse(raw);
}

async function checkOwnership(orgId: string, programId: string, companyId: string | null) {
  const program = await db.program.findFirst({ where: { id: programId, organizationId: orgId } });
  if (!program) return "Formation introuvable";
  if (companyId && !(await db.company.findFirst({ where: { id: companyId, organizationId: orgId } }))) return "Entreprise introuvable";
  return null;
}

export async function createSession(_: SessionFormState, formData: FormData): Promise<SessionFormState> {
  const parsed = read(formData);
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  const org = await getCurrentOrganization();
  const err = await checkOwnership(org.id, parsed.data.programId, parsed.data.companyId);
  if (err) return { error: err };
  const program = await db.program.findUniqueOrThrow({ where: { id: parsed.data.programId } });
  const session = await db.session.create({
    data: {
      ...parsed.data,
      maxLearners: parsed.data.maxLearners === null ? null : Math.round(parsed.data.maxLearners),
      priceExclTax: parsed.data.priceExclTax ?? program.priceExclTax,
      organizationId: org.id,
    },
  });
  revalidatePath("/sessions");
  redirect(`/sessions/${session.id}`);
}

export async function updateSession(id: string, _: SessionFormState, formData: FormData): Promise<SessionFormState> {
  const parsed = read(formData);
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  const org = await getCurrentOrganization();
  const err = await checkOwnership(org.id, parsed.data.programId, parsed.data.companyId);
  if (err) return { error: err };
  await db.session.update({
    where: { id, organizationId: org.id },
    data: { ...parsed.data, maxLearners: parsed.data.maxLearners === null ? null : Math.round(parsed.data.maxLearners) },
  });
  revalidatePath(`/sessions/${id}`);
  return {};
}

export async function deleteSession(id: string) {
  const org = await getCurrentOrganization();
  await db.session.delete({ where: { id, organizationId: org.id } });
  revalidatePath("/sessions");
  redirect("/sessions");
}

async function ownedSession(id: string) {
  const org = await getCurrentOrganization();
  const session = await db.session.findFirst({ where: { id, organizationId: org.id } });
  if (!session) throw new Error("Session introuvable");
  return { org, session };
}

/** Recalcule les dates de début et de fin à partir des créneaux. */
async function syncDates(sessionId: string) {
  const agg = await db.sessionSlot.aggregate({ where: { sessionId }, _min: { startsAt: true }, _max: { endsAt: true } });
  await db.session.update({ where: { id: sessionId }, data: { startDate: agg._min.startsAt, endDate: agg._max.endsAt } });
}

export async function addSlot(sessionId: string, _: SessionFormState, formData: FormData): Promise<SessionFormState> {
  await ownedSession(sessionId);
  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end))
    return { error: "Date et horaires obligatoires" };
  const startsAt = new Date(`${date}T${start}:00`);
  const endsAt = new Date(`${date}T${end}:00`);
  if (endsAt <= startsAt) return { error: "L'heure de fin doit être après l'heure de début" };
  await db.sessionSlot.create({ data: { sessionId, startsAt, endsAt, isRemote: formData.get("isRemote") === "on" } });
  await syncDates(sessionId);
  revalidatePath(`/sessions/${sessionId}`);
  return {};
}

export async function deleteSlot(sessionId: string, slotId: string) {
  await ownedSession(sessionId);
  await db.sessionSlot.delete({ where: { id: slotId, sessionId } });
  await syncDates(sessionId);
  revalidatePath(`/sessions/${sessionId}`);
}

export async function addTrainer(sessionId: string, formData: FormData) {
  const { org } = await ownedSession(sessionId);
  const trainerId = String(formData.get("trainerId") ?? "");
  if (!(await db.trainer.findFirst({ where: { id: trainerId, organizationId: org.id } }))) return;
  await db.sessionTrainer.upsert({
    where: { sessionId_trainerId: { sessionId, trainerId } },
    create: { sessionId, trainerId },
    update: {},
  });
  revalidatePath(`/sessions/${sessionId}`);
}

export async function removeTrainer(sessionId: string, trainerId: string) {
  await ownedSession(sessionId);
  await db.sessionTrainer.delete({ where: { sessionId_trainerId: { sessionId, trainerId } } });
  revalidatePath(`/sessions/${sessionId}`);
}

export async function addEnrollment(sessionId: string, _: SessionFormState, formData: FormData): Promise<SessionFormState> {
  const { org, session } = await ownedSession(sessionId);
  const learnerId = String(formData.get("learnerId") ?? "");
  const funderId = String(formData.get("funderId") ?? "") || null;
  const fundedRaw = String(formData.get("fundedAmount") ?? "").trim().replace(",", ".");
  const fundedAmount = fundedRaw === "" ? null : Number(fundedRaw);
  if (fundedAmount !== null && (Number.isNaN(fundedAmount) || fundedAmount < 0)) return { error: "Montant pris en charge invalide" };
  const learner = await db.learner.findFirst({ where: { id: learnerId, organizationId: org.id } });
  if (!learner) return { error: "Choisissez un stagiaire" };
  if (funderId && !(await db.funder.findFirst({ where: { id: funderId, organizationId: org.id } }))) return { error: "Financeur introuvable" };
  if (await db.enrollment.findUnique({ where: { sessionId_learnerId: { sessionId, learnerId } } }))
    return { error: "Ce stagiaire est déjà inscrit" };

  const active = await db.enrollment.count({ where: { sessionId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } });
  const full = session.maxLearners !== null && active >= session.maxLearners;
  await db.enrollment.create({
    data: {
      sessionId,
      learnerId,
      funderId,
      fundedAmount: funderId ? fundedAmount : null,
      companyId: learner.companyId ?? session.companyId,
      priceExclTax: session.priceExclTax,
      status: full ? "WAITING_LIST" : "PRE_REGISTERED",
    },
  });
  revalidatePath(`/sessions/${sessionId}`);
  return {};
}

export async function setEnrollmentStatus(sessionId: string, enrollmentId: string, formData: FormData) {
  await ownedSession(sessionId);
  const status = z.enum(["PRE_REGISTERED", "CONFIRMED", "CANCELLED", "WAITING_LIST"]).parse(formData.get("status"));
  await db.enrollment.update({ where: { id: enrollmentId, sessionId }, data: { status } });
  revalidatePath(`/sessions/${sessionId}`);
}

export async function removeEnrollment(sessionId: string, enrollmentId: string) {
  await ownedSession(sessionId);
  await db.enrollment.delete({ where: { id: enrollmentId, sessionId } });
  revalidatePath(`/sessions/${sessionId}`);
}

/** Saisie manuelle de la présence par le gestionnaire (sans signature). */
export async function setAttendance(sessionId: string, slotId: string, learnerId: string, value: "present" | "absent" | "clear") {
  await ownedSession(sessionId);
  const slot = await db.sessionSlot.findFirst({ where: { id: slotId, sessionId } });
  const enrolled = await db.enrollment.findFirst({ where: { sessionId, learnerId } });
  if (!slot || !enrolled) return;
  const existing = await db.attendance.findUnique({ where: { slotId_learnerId: { slotId, learnerId } } });
  if (existing?.signature) return; // une signature ne s'écrase pas
  if (value === "clear") {
    if (existing) await db.attendance.delete({ where: { id: existing.id } });
  } else {
    await db.attendance.upsert({
      where: { slotId_learnerId: { slotId, learnerId } },
      create: { slotId, learnerId, present: value === "present" },
      update: { present: value === "present" },
    });
  }
  revalidatePath(`/sessions/${sessionId}`);
}

/* ---------- Évaluations ---------- */

export async function createSurvey(sessionId: string, formData: FormData) {
  const { session } = await ownedSession(sessionId);
  const { defaultQuestions, typeInfo } = await import("@/lib/surveys");
  const type = z.enum(["POSITIONING", "KNOWLEDGE", "HOT_SATISFACTION", "COLD_SATISFACTION", "TRAINER"]).parse(formData.get("type"));
  const program = await db.program.findUniqueOrThrow({ where: { id: session.programId } });
  await db.survey.create({ data: { sessionId, type, title: typeInfo(type).title, questions: defaultQuestions(type, program.objectives) } });
  revalidatePath(`/sessions/${sessionId}`);
}

export async function toggleSurvey(sessionId: string, surveyId: string) {
  await ownedSession(sessionId);
  const survey = await db.survey.findFirst({ where: { id: surveyId, sessionId } });
  if (!survey) return;
  await db.survey.update({ where: { id: surveyId }, data: { isOpen: !survey.isOpen } });
  revalidatePath(`/sessions/${sessionId}`);
}

export async function deleteSurvey(sessionId: string, surveyId: string) {
  await ownedSession(sessionId);
  const survey = await db.survey.findFirst({ where: { id: surveyId, sessionId }, include: { _count: { select: { responses: true } } } });
  if (!survey || survey._count.responses > 0) return;
  await db.survey.delete({ where: { id: surveyId } });
  revalidatePath(`/sessions/${sessionId}`);
}
