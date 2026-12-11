"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canSign, recordAttendance, validSignature } from "@/lib/attendance";

type State = { error?: string; ok?: boolean };

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? null;
}

/** Le stagiaire signe un créneau d'une session à laquelle il est inscrit. */
export async function learnerSign(slotId: string, _: State, formData: FormData): Promise<State> {
  const user = await requireUser(["LEARNER"]);
  if (!user.learnerId) return { error: "Compte non rattaché à un stagiaire" };
  const slot = await db.sessionSlot.findFirst({
    where: { id: slotId, session: { organizationId: user.organizationId, enrollments: { some: { learnerId: user.learnerId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } } },
  });
  if (!slot) return { error: "Créneau introuvable" };
  if (!canSign(slot)) return { error: "La signature n'est possible que le jour du créneau" };
  const signature = String(formData.get("signature") ?? "");
  if (!validSignature(signature)) return { error: "Signature invalide, recommencez" };
  await recordAttendance({ slotId, learnerId: user.learnerId, present: true, signature, ipAddress: await ip() });
  revalidatePath("/extranet");
  return { ok: true };
}

async function trainerSlot(slotId: string) {
  const user = await requireUser(["TRAINER"]);
  if (!user.trainerId) throw new Error("Compte non rattaché à un formateur");
  const slot = await db.sessionSlot.findFirst({
    where: { id: slotId, session: { organizationId: user.organizationId, trainers: { some: { trainerId: user.trainerId } } } },
  });
  if (!slot) throw new Error("Créneau introuvable");
  return { user, slot, trainerId: user.trainerId };
}

export async function trainerSign(slotId: string, _: State, formData: FormData): Promise<State> {
  const { slot, trainerId } = await trainerSlot(slotId);
  if (!canSign(slot)) return { error: "La signature n'est possible que le jour du créneau" };
  const signature = String(formData.get("signature") ?? "");
  if (!validSignature(signature)) return { error: "Signature invalide, recommencez" };
  await recordAttendance({ slotId, trainerId, present: true, signature, ipAddress: await ip() });
  revalidatePath(`/extranet/session/${slot.sessionId}`);
  return { ok: true };
}

/** Le formateur peut signaler un stagiaire absent (ou annuler une absence). */
export async function trainerMarkAbsent(slotId: string, learnerId: string, absent: boolean) {
  const { slot } = await trainerSlot(slotId);
  const enrolled = await db.enrollment.findFirst({ where: { sessionId: slot.sessionId, learnerId } });
  if (!enrolled) return;
  const existing = await db.attendance.findUnique({ where: { slotId_learnerId: { slotId, learnerId } } });
  if (absent) await recordAttendance({ slotId, learnerId, present: false });
  else if (existing && !existing.signature) await db.attendance.delete({ where: { id: existing.id } });
  revalidatePath(`/extranet/session/${slot.sessionId}`);
}

/** Signature du stagiaire sur l'appareil du formateur (tablette passée dans la salle). */
export async function learnerSignOnTrainerDevice(slotId: string, learnerId: string, _: State, formData: FormData): Promise<State> {
  const { slot } = await trainerSlot(slotId);
  if (!canSign(slot)) return { error: "La signature n'est possible que le jour du créneau" };
  const enrolled = await db.enrollment.findFirst({ where: { sessionId: slot.sessionId, learnerId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } });
  if (!enrolled) return { error: "Stagiaire non inscrit" };
  const signature = String(formData.get("signature") ?? "");
  if (!validSignature(signature)) return { error: "Signature invalide, recommencez" };
  await recordAttendance({ slotId, learnerId, present: true, signature, ipAddress: await ip() });
  revalidatePath(`/extranet/session/${slot.sessionId}`);
  return { ok: true };
}

/** Réponse à une évaluation par le stagiaire ou le formateur connecté. */
export async function answerSurvey(surveyId: string, _: State, formData: FormData): Promise<State> {
  const user = await requireUser(["LEARNER", "TRAINER"]);
  const { parseAnswers, typeInfo } = await import("@/lib/surveys");
  const survey = await db.survey.findFirst({ where: { id: surveyId, isOpen: true, session: { organizationId: user.organizationId } } });
  if (!survey) return { error: "Cette évaluation n'est plus ouverte" };
  const audience = typeInfo(survey.type).audience;
  let who: { learnerId: string } | { trainerId: string };
  if (user.role === "LEARNER" && audience === "learner" && user.learnerId) {
    const ok = await db.enrollment.findFirst({ where: { sessionId: survey.sessionId, learnerId: user.learnerId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } });
    if (!ok) return { error: "Accès refusé" };
    who = { learnerId: user.learnerId };
  } else if (user.role === "TRAINER" && audience === "trainer" && user.trainerId) {
    const ok = await db.sessionTrainer.findFirst({ where: { sessionId: survey.sessionId, trainerId: user.trainerId } });
    if (!ok) return { error: "Accès refusé" };
    who = { trainerId: user.trainerId };
  } else return { error: "Accès refusé" };

  const { answers, error } = parseAnswers(survey.questions as never, formData);
  if (error || !answers) return { error };
  const exists = await db.surveyResponse.findFirst({ where: { surveyId, ...who } });
  if (exists) return { error: "Vous avez déjà répondu" };
  await db.surveyResponse.create({ data: { surveyId, answers, ...who } });
  revalidatePath("/extranet");
  return { ok: true };
}
