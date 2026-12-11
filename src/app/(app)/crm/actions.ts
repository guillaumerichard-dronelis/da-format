"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { OpportunityStage } from "@prisma/client";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { getCurrentUser } from "@/lib/auth";
import { nextNumber } from "@/lib/billing";
import { stages } from "@/lib/crm";
import { emit } from "@/lib/webhooks";

export type CrmState = { error?: string; ok?: boolean };

const opt = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? undefined : s;
};

const schema = z.object({
  title: z.string({ message: "Intitulé obligatoire" }).trim().min(1, "Intitulé obligatoire").max(200),
  source: z.string().max(100).optional(),
  companyId: z.string().optional(),
  programId: z.string().optional(),
  contactName: z.string().max(200).optional(),
  email: z.string().email("E-mail invalide").max(200).optional(),
  phone: z.string().max(50).optional(),
  learnersCount: z.coerce.number().int().min(1, "Nombre de stagiaires invalide").max(10000).optional(),
  amount: z.coerce.number().min(0, "Montant invalide").max(10_000_000).optional(),
  expectedAt: z.coerce.date({ message: "Date invalide" }).optional(),
  message: z.string().max(5000).optional(),
});

async function parse(formData: FormData, orgId: string) {
  const raw = Object.fromEntries(
    ["title", "source", "companyId", "programId", "contactName", "email", "phone", "learnersCount", "amount", "expectedAt", "message"].map((k) => [
      k,
      k === "amount" ? opt(formData.get(k))?.replace(",", ".").replace(/\s/g, "") : opt(formData.get(k)),
    ]),
  );
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message } as const;
  const d = parsed.data;
  if (d.companyId && !(await db.company.findFirst({ where: { id: d.companyId, organizationId: orgId } }))) return { error: "Entreprise introuvable" } as const;
  if (d.programId && !(await db.program.findFirst({ where: { id: d.programId, organizationId: orgId } }))) return { error: "Formation introuvable" } as const;
  return {
    data: {
      ...d,
      source: d.source ?? null,
      companyId: d.companyId ?? null,
      programId: d.programId ?? null,
      contactName: d.contactName ?? null,
      email: d.email ?? null,
      phone: d.phone ?? null,
      learnersCount: d.learnersCount ?? null,
      amount: d.amount ?? null,
      expectedAt: d.expectedAt ?? null,
      message: d.message ?? null,
    },
  } as const;
}

async function owned(id: string) {
  const org = await getCurrentOrganization();
  const opp = await db.opportunity.findFirst({ where: { id, organizationId: org.id } });
  if (!opp) throw new Error("Opportunité introuvable");
  return { org, opp };
}

const refresh = (id?: string) => {
  revalidatePath("/crm");
  revalidatePath("/");
  if (id) revalidatePath(`/crm/${id}`);
};

export async function createOpportunity(_: CrmState, formData: FormData): Promise<CrmState> {
  const org = await getCurrentOrganization();
  const r = await parse(formData, org.id);
  if ("error" in r) return { error: r.error };
  const opp = await db.opportunity.create({ data: { ...r.data, organizationId: org.id } });
  emit(org.id, "opportunity.created", { id: opp.id, source: opp.source, title: opp.title, companyId: opp.companyId, programId: opp.programId, amount: opp.amount });
  refresh();
  redirect(`/crm/${opp.id}`);
}

export async function updateOpportunity(id: string, _: CrmState, formData: FormData): Promise<CrmState> {
  const { org } = await owned(id);
  const r = await parse(formData, org.id);
  if ("error" in r) return { error: r.error };
  await db.opportunity.update({ where: { id }, data: r.data });
  refresh(id);
  return { ok: true };
}

export async function setStage(id: string, _: CrmState, formData: FormData): Promise<CrmState> {
  await owned(id);
  const stage = String(formData.get("stage") ?? "") as OpportunityStage;
  if (!stages.some((s) => s.value === stage)) return { error: "Étape inconnue" };
  const lostReason = opt(formData.get("lostReason"))?.slice(0, 500) ?? null;
  if (stage === "LOST" && !lostReason) return { error: "Indiquez la raison de la perte" };
  await db.opportunity.update({ where: { id }, data: { stage, lostReason: stage === "LOST" ? lostReason : null } });
  refresh(id);
  return { ok: true };
}

export async function deleteOpportunity(id: string): Promise<void> {
  await owned(id);
  await db.opportunity.delete({ where: { id } });
  refresh();
  redirect("/crm");
}

/* ---------- Tâches de relance ---------- */

export async function addTask(opportunityId: string, _: CrmState, formData: FormData): Promise<CrmState> {
  await owned(opportunityId);
  const title = String(formData.get("title") ?? "").trim().slice(0, 300);
  if (!title) return { error: "Décrivez la tâche" };
  const dueRaw = opt(formData.get("dueAt"));
  const dueAt = dueRaw ? new Date(dueRaw) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) return { error: "Date invalide" };
  await db.crmTask.create({ data: { opportunityId, title, dueAt } });
  refresh(opportunityId);
  return { ok: true };
}

async function ownedTask(taskId: string) {
  const org = await getCurrentOrganization();
  const task = await db.crmTask.findFirst({ where: { id: taskId, opportunity: { organizationId: org.id } } });
  if (!task) throw new Error("Tâche introuvable");
  return task;
}

export async function toggleTask(taskId: string): Promise<void> {
  const task = await ownedTask(taskId);
  await db.crmTask.update({ where: { id: taskId }, data: { doneAt: task.doneAt ? null : new Date() } });
  refresh(task.opportunityId);
}

export async function deleteTask(taskId: string): Promise<void> {
  const task = await ownedTask(taskId);
  await db.crmTask.delete({ where: { id: taskId } });
  refresh(task.opportunityId);
}

/* ---------- Notes ---------- */

export async function addNote(opportunityId: string, _: CrmState, formData: FormData): Promise<CrmState> {
  await owned(opportunityId);
  const body = String(formData.get("body") ?? "").trim().slice(0, 5000);
  if (!body) return { error: "Note vide" };
  const user = await getCurrentUser();
  await db.crmNote.create({ data: { opportunityId, body, authorName: user?.name ?? null } });
  refresh(opportunityId);
  return { ok: true };
}

/* ---------- Conversion en devis ---------- */

export async function createQuoteFromOpportunity(id: string): Promise<CrmState> {
  const { org, opp } = await owned(id);
  if (opp.quoteId) return { error: "Un devis existe déjà pour cette opportunité" };
  if (!opp.companyId) return { error: "Associez d'abord une entreprise à l'opportunité" };
  const program = opp.programId ? await db.program.findFirst({ where: { id: opp.programId, organizationId: org.id } }) : null;
  const vatRate = org.vatExempt ? 0 : Number(program?.vatRate ?? 20);
  const qty = opp.learnersCount ?? 1;
  const line = opp.amount !== null
    ? { label: program ? `Formation « ${program.title} »` : opp.title, quantity: 1, unitPrice: Number(opp.amount), vatRate }
    : program?.priceExclTax
      ? { label: `Formation « ${program.title} »`, quantity: qty, unitPrice: Number(program.priceExclTax), vatRate }
      : null;
  const quote = await db.$transaction(async (tx) => {
    const q = await tx.quote.create({
      data: {
        organizationId: org.id,
        number: await nextNumber(tx, org.id, "D"),
        companyId: opp.companyId,
        validUntil: new Date(Date.now() + 30 * 864e5),
        notes: opp.learnersCount ? `${opp.learnersCount} stagiaire(s)` : null,
        lines: line ? { create: [{ ...line, position: 0 }] } : undefined,
      },
    });
    await tx.opportunity.update({
      where: { id },
      data: { quoteId: q.id, stage: opp.stage === "LEAD" || opp.stage === "QUALIFIED" ? "PROPOSAL" : opp.stage },
    });
    return q;
  });
  refresh(id);
  revalidatePath("/facturation");
  redirect(`/facturation/devis/${quote.id}`);
}
