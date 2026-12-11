"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { CourseModuleKind, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { isHttpUrl, moduleKinds, questionsSchema } from "@/lib/elearning";

export type ElState = { error?: string; ok?: boolean };

const str = (f: FormData, k: string, max = 20000) => String(f.get(k) ?? "").trim().slice(0, max) || null;

async function ownedCourse(id: string) {
  const org = await getCurrentOrganization();
  const course = await db.course.findFirst({ where: { id, organizationId: org.id } });
  if (!course) throw new Error("Parcours introuvable");
  return { org, course };
}

async function ownedModule(id: string) {
  const org = await getCurrentOrganization();
  const mod = await db.courseModule.findFirst({ where: { id, course: { organizationId: org.id } } });
  if (!mod) throw new Error("Module introuvable");
  return { org, mod };
}

async function courseData(f: FormData, orgId: string) {
  const title = str(f, "title", 200);
  if (!title) return { error: "Titre obligatoire" } as const;
  const programId = str(f, "programId");
  if (programId && !(await db.program.findFirst({ where: { id: programId, organizationId: orgId } }))) return { error: "Formation introuvable" } as const;
  const hoursRaw = str(f, "estimatedHours")?.replace(",", ".");
  const estimatedHours = hoursRaw ? Number(hoursRaw) : null;
  if (estimatedHours !== null && (!Number.isFinite(estimatedHours) || estimatedHours < 0 || estimatedHours > 1000)) return { error: "Durée estimée invalide" } as const;
  return { data: { title, programId, description: str(f, "description", 5000), estimatedHours } } as const;
}

const refresh = (courseId: string) => {
  revalidatePath("/elearning");
  revalidatePath(`/elearning/${courseId}`);
};

export async function createCourse(_: ElState, f: FormData): Promise<ElState> {
  const org = await getCurrentOrganization();
  const r = await courseData(f, org.id);
  if ("error" in r) return { error: r.error };
  const course = await db.course.create({ data: { ...r.data, organizationId: org.id } });
  redirect(`/elearning/${course.id}`);
}

export async function updateCourse(id: string, _: ElState, f: FormData): Promise<ElState> {
  const { org } = await ownedCourse(id);
  const r = await courseData(f, org.id);
  if ("error" in r) return { error: r.error };
  await db.course.update({ where: { id }, data: r.data });
  refresh(id);
  return { ok: true };
}

export async function deleteCourse(id: string): Promise<void> {
  await ownedCourse(id);
  await db.course.delete({ where: { id } });
  revalidatePath("/elearning");
  redirect("/elearning");
}

/* ---------- Modules ---------- */

export async function addModule(courseId: string, _: ElState, f: FormData): Promise<ElState> {
  await ownedCourse(courseId);
  const title = str(f, "title", 200);
  const kind = String(f.get("kind") ?? "") as CourseModuleKind;
  if (!title) return { error: "Titre obligatoire" };
  if (!moduleKinds.some((k) => k.value === kind)) return { error: "Type de module inconnu" };
  const last = await db.courseModule.aggregate({ where: { courseId }, _max: { position: true } });
  const mod = await db.courseModule.create({ data: { courseId, title, kind, position: (last._max.position ?? -1) + 1, passScore: kind === "QUIZ" ? 70 : null } });
  refresh(courseId);
  redirect(`/elearning/${courseId}/modules/${mod.id}`);
}

export async function updateModule(id: string, _: ElState, f: FormData): Promise<ElState> {
  const { mod } = await ownedModule(id);
  const title = str(f, "title", 200);
  if (!title) return { error: "Titre obligatoire" };
  const url = str(f, "url", 2000);
  if (url && !isHttpUrl(url)) return { error: "L'adresse doit commencer par https://" };
  if ((mod.kind === "VIDEO" || mod.kind === "LINK") && !url) return { error: "Renseignez l'adresse de la vidéo ou de la ressource" };
  let questions: Prisma.InputJsonValue | undefined;
  let passScore: number | null = null;
  if (mod.kind === "QUIZ") {
    let raw: unknown;
    try {
      raw = JSON.parse(String(f.get("questions") ?? "[]"));
    } catch {
      return { error: "Questions illisibles" };
    }
    const parsed = questionsSchema.safeParse(raw);
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    if (parsed.data.some((q) => q.correct.some((c) => c >= q.choices.length))) return { error: "Bonne réponse hors liste" };
    questions = parsed.data;
    passScore = Number(f.get("passScore") ?? 70);
    if (!Number.isInteger(passScore) || passScore < 0 || passScore > 100) return { error: "Seuil de réussite entre 0 et 100 %" };
  }
  await db.courseModule.update({ where: { id }, data: { title, content: str(f, "content"), url, passScore, ...(questions ? { questions } : {}) } });
  refresh(mod.courseId);
  revalidatePath(`/elearning/${mod.courseId}/modules/${id}`);
  return { ok: true };
}

export async function deleteModule(id: string): Promise<void> {
  const { mod } = await ownedModule(id);
  await db.courseModule.delete({ where: { id } });
  refresh(mod.courseId);
  redirect(`/elearning/${mod.courseId}`);
}

export async function moveModule(id: string, direction: -1 | 1): Promise<void> {
  const { mod } = await ownedModule(id);
  const siblings = await db.courseModule.findMany({ where: { courseId: mod.courseId }, orderBy: [{ position: "asc" }, { id: "asc" }] });
  const i = siblings.findIndex((m) => m.id === id);
  const j = i + direction;
  if (j < 0 || j >= siblings.length) return;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await db.$transaction(siblings.map((m, k) => db.courseModule.update({ where: { id: m.id }, data: { position: k } })));
  refresh(mod.courseId);
}

/* ---------- Rattachement aux sessions ---------- */

export async function linkCourse(sessionId: string, _: ElState, f: FormData): Promise<ElState> {
  const org = await getCurrentOrganization();
  const courseId = String(f.get("courseId") ?? "");
  const [session, course] = await Promise.all([
    db.session.findFirst({ where: { id: sessionId, organizationId: org.id } }),
    db.course.findFirst({ where: { id: courseId, organizationId: org.id } }),
  ]);
  if (!session || !course) return { error: "Choisissez un parcours" };
  await db.sessionCourse.upsert({ where: { sessionId_courseId: { sessionId, courseId } }, create: { sessionId, courseId }, update: {} });
  revalidatePath(`/sessions/${sessionId}`);
  return { ok: true };
}

export async function unlinkCourse(sessionId: string, courseId: string): Promise<void> {
  const org = await getCurrentOrganization();
  if (!(await db.session.findFirst({ where: { id: sessionId, organizationId: org.id } }))) return;
  await db.sessionCourse.deleteMany({ where: { sessionId, courseId } });
  revalidatePath(`/sessions/${sessionId}`);
}
