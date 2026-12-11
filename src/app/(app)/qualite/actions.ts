"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";

export type EvidenceState = { error?: string; ok?: boolean };

export async function addEvidence(_: EvidenceState, formData: FormData): Promise<EvidenceState> {
  const org = await getCurrentOrganization();
  const indicator = Number(formData.get("indicator"));
  const title = String(formData.get("title") ?? "").trim();
  const fileUrl = String(formData.get("fileUrl") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!Number.isInteger(indicator) || indicator < 1 || indicator > 32) return { error: "Indicateur invalide" };
  if (!title) return { error: "Titre obligatoire" };
  if (fileUrl && !/^https?:\/\//.test(fileUrl)) return { error: "Le lien doit commencer par http:// ou https://" };
  await db.qualityEvidence.create({ data: { organizationId: org.id, indicator, title, fileUrl, note } });
  revalidatePath("/qualite");
  return { ok: true };
}

export async function deleteEvidence(id: string) {
  const org = await getCurrentOrganization();
  await db.qualityEvidence.deleteMany({ where: { id, organizationId: org.id } });
  revalidatePath("/qualite");
}
