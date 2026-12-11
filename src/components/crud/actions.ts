"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { entities, type EntityKind } from "@/lib/entities";
import { repo } from "@/lib/entity-repo";
import { getCurrentOrganization } from "@/lib/org";

export type CrudState = { errors?: Record<string, string> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parse(kind: EntityKind, formData: FormData) {
  const errors: Record<string, string> = {};
  const data: Record<string, unknown> = {};
  for (const f of entities[kind].fields) {
    const raw = formData.get(f.name);
    if (f.type === "checkbox") {
      data[f.name] = raw === "on";
      continue;
    }
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) {
      if (f.required) errors[f.name] = "Champ obligatoire";
      data[f.name] = null;
      continue;
    }
    if (f.type === "email" && !EMAIL.test(value)) errors[f.name] = "Email invalide";
    if (f.type === "number") {
      const n = Number(value.replace(",", "."));
      if (Number.isNaN(n)) errors[f.name] = "Nombre invalide";
      data[f.name] = n;
      continue;
    }
    if (f.type === "select" && f.options && !f.options.some((o) => o.value === value)) errors[f.name] = "Valeur invalide";
    data[f.name] = value;
  }
  return { data, errors };
}

export async function saveEntity(kind: EntityKind, id: string | null, _: CrudState, formData: FormData): Promise<CrudState> {
  const { data, errors } = parse(kind, formData);
  if (Object.keys(errors).length) return { errors };
  const org = await getCurrentOrganization();
  const cfg = entities[kind];

  if (typeof data.companyId === "string") {
    const ok = await repo("company").findFirst({ where: { id: data.companyId, organizationId: org.id } });
    if (!ok) return { errors: { companyId: "Entreprise introuvable" } };
  }

  if (id) await repo(kind).update({ where: { id, organizationId: org.id }, data });
  else await repo(kind).create({ data: { ...data, organizationId: org.id } });
  revalidatePath(cfg.path);
  redirect(cfg.path);
}

export async function deleteEntity(kind: EntityKind, id: string): Promise<void> {
  const org = await getCurrentOrganization();
  await repo(kind).delete({ where: { id, organizationId: org.id } });
  revalidatePath(entities[kind].path);
  redirect(entities[kind].path);
}
