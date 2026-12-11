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
  const iban = String(formData.get("iban") ?? "").replace(/\s/g, "").toUpperCase() || null;
  const bic = String(formData.get("bic") ?? "").trim().toUpperCase() || null;
  const paymentTermDays = Number(formData.get("paymentTermDays") || 30);
  if (!Number.isInteger(paymentTermDays) || paymentTermDays < 0 || paymentTermDays > 60) return { error: "Délai de paiement entre 0 et 60 jours" };
  if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return { error: "IBAN invalide" };
  if (data.siret && !/^\d{14}$/.test(data.siret.replace(/\s/g, ""))) return { error: "Le SIRET doit contenir 14 chiffres" };
  await db.organization.update({ where: { id: org.id }, data: { ...data, name: data.name, iban, bic, paymentTermDays, vatExempt: formData.get("vatExempt") === "on" } });
  revalidatePath("/", "layout");
  return { ok: true };
}

const RESERVED_SLUGS = new Set(["admin", "api", "connexion", "extranet"]);

export async function saveCatalog(_: OrgState, formData: FormData): Promise<OrgState> {
  const org = await getCurrentOrganization();
  const slug = String(formData.get("catalogSlug") ?? "").trim().toLowerCase() || null;
  const enabled = formData.get("catalogEnabled") === "on";
  const intro = String(formData.get("catalogIntro") ?? "").trim().slice(0, 2000) || null;
  if (slug && (!/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/.test(slug) || RESERVED_SLUGS.has(slug)))
    return { error: "Adresse invalide : 3 à 50 caractères, lettres minuscules, chiffres et tirets" };
  if (enabled && !slug) return { error: "Choisissez une adresse pour publier le catalogue" };
  if (slug && (await db.organization.findFirst({ where: { catalogSlug: slug, NOT: { id: org.id } } }))) return { error: "Cette adresse est déjà prise" };
  await db.organization.update({ where: { id: org.id }, data: { catalogSlug: slug, catalogEnabled: enabled, catalogIntro: intro } });
  revalidatePath("/parametres");
  if (slug) revalidatePath(`/catalogue/${slug}`);
  return { ok: true };
}
