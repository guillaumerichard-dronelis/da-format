"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";

const fields = ["name", "siret", "nda", "address", "postalCode", "city", "email", "phone", "legalNotice"] as const;

export type OrgState = { ok?: boolean; error?: string };

export async function saveOrganization(_: OrgState, formData: FormData): Promise<OrgState> {
  const org = await getCurrentOrganization();
  const data: Record<string, string | null> = {};
  for (const f of fields) {
    const v = String(formData.get(f) ?? "").trim();
    data[f] = v === "" ? null : v;
  }
  if (!data.name) return { error: "Le nom de l'organisme est obligatoire" };
  if (data.siret && !/^\d{14}$/.test(data.siret.replace(/\s/g, ""))) return { error: "Le SIRET doit contenir 14 chiffres" };
  await db.organization.update({ where: { id: org.id }, data: { ...data, name: data.name } });
  revalidatePath("/", "layout");
  return { ok: true };
}
