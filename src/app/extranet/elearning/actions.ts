"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { grade, parseQuestions } from "@/lib/elearning";
import { learnerModule } from "@/lib/learner-courses";

export type QuizState = { error?: string; score?: number; passed?: boolean; results?: boolean[] };

async function current(moduleId: string) {
  const user = await requireUser(["LEARNER"]);
  if (!user.learnerId) throw new Error("Compte non rattaché à un stagiaire");
  const mod = await learnerModule(moduleId, user.learnerId, user.organizationId);
  if (!mod) throw new Error("Module introuvable");
  return { learnerId: user.learnerId, mod };
}

export async function completeModule(moduleId: string): Promise<void> {
  const { learnerId, mod } = await current(moduleId);
  if (mod.kind === "QUIZ") return;
  await db.moduleProgress.upsert({
    where: { moduleId_learnerId: { moduleId, learnerId } },
    create: { moduleId, learnerId, completedAt: new Date() },
    update: { completedAt: new Date() },
  });
  revalidatePath(`/extranet/elearning/${mod.courseId}`);
}

export async function submitQuiz(moduleId: string, _: QuizState, formData: FormData): Promise<QuizState> {
  const { learnerId, mod } = await current(moduleId);
  const questions = parseQuestions(mod.questions);
  if (mod.kind !== "QUIZ" || questions.length === 0) return { error: "Quiz indisponible" };
  const answers = questions.map((q, i) =>
    formData.getAll(`q${i}`).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < q.choices.length),
  );
  if (answers.some((a) => a.length === 0)) return { error: "Répondez à toutes les questions" };
  const { results, score } = grade(questions, answers);
  const passed = score >= (mod.passScore ?? 0);
  const prev = await db.moduleProgress.findUnique({ where: { moduleId_learnerId: { moduleId, learnerId } } });
  await db.moduleProgress.upsert({
    where: { moduleId_learnerId: { moduleId, learnerId } },
    create: { moduleId, learnerId, attempts: 1, score, answers, completedAt: passed ? new Date() : null },
    update: {
      attempts: { increment: 1 },
      answers,
      score: Math.max(score, prev?.score ?? 0),
      ...(passed && !prev?.completedAt ? { completedAt: new Date() } : {}),
    },
  });
  revalidatePath(`/extranet/elearning/${mod.courseId}`);
  return { score, passed, results };
}
