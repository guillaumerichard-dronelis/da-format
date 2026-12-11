"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";

const optionalText = z.string().trim().transform((v) => (v === "" ? null : v));
const optionalNumber = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
  .refine((v) => v === null || !Number.isNaN(v), "Nombre invalide");

const programSchema = z.object({
  title: z.string().trim().min(3, "Le titre doit faire au moins 3 caractères"),
  reference: optionalText,
  subtitle: optionalText,
  objectives: optionalText,
  prerequisites: optionalText,
  targetAudience: optionalText,
  durationHours: z
    .string()
    .trim()
    .transform((v) => Number(v.replace(",", ".")))
    .refine((v) => !Number.isNaN(v) && v > 0, "Durée en heures obligatoire"),
  durationDays: optionalNumber,
  content: optionalText,
  teachingMethods: optionalText,
  evaluationMethods: optionalText,
  accessibility: optionalText,
  accessDelay: optionalText,
  priceExclTax: optionalNumber,
  isPublished: z.string().optional().transform((v) => v === "on"),
  certifying: z.string().optional().transform((v) => v === "on"),
  nsfCode: optionalText,
});

export type FormState = { errors?: Record<string, string[] | undefined> };

function parse(formData: FormData) {
  const raw = Object.fromEntries(
    Object.keys(programSchema.shape).map((k) => [k, (formData.get(k) as string | null) ?? undefined]),
  );
  for (const k of Object.keys(raw)) if (k !== "isPublished" && k !== "certifying" && raw[k] === undefined) raw[k] = "";
  return programSchema.safeParse(raw);
}

export async function createProgram(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = parse(formData);
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  const org = await getCurrentOrganization();
  const program = await db.program.create({ data: { ...parsed.data, organizationId: org.id } });
  revalidatePath("/formations");
  redirect(`/formations/${program.id}`);
}

export async function updateProgram(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const parsed = parse(formData);
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors };
  const org = await getCurrentOrganization();
  await db.program.update({ where: { id, organizationId: org.id }, data: parsed.data });
  revalidatePath("/formations");
  redirect(`/formations/${id}`);
}

export async function deleteProgram(id: string) {
  const org = await getCurrentOrganization();
  await db.program.delete({ where: { id, organizationId: org.id } });
  revalidatePath("/formations");
  redirect("/formations");
}
