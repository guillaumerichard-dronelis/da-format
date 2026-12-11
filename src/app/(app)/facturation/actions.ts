"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { nextNumber, paidAmount, totals } from "@/lib/billing";
import { emit } from "@/lib/webhooks";

export type BillingState = { error?: string };

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").trim().replace(",", "."));
const dateRange = (s: { startDate: Date | null; endDate: Date | null }) =>
  s.startDate
    ? ` du ${s.startDate.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })} au ${s.endDate!.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}`
    : "";

async function ownedInvoice(id: string) {
  const org = await getCurrentOrganization();
  const invoice = await db.invoice.findFirst({ where: { id, organizationId: org.id }, include: { lines: true, payments: true } });
  if (!invoice) throw new Error("Facture introuvable");
  return { org, invoice };
}

async function ownedQuote(id: string) {
  const org = await getCurrentOrganization();
  const quote = await db.quote.findFirst({ where: { id, organizationId: org.id }, include: { lines: true } });
  if (!quote) throw new Error("Devis introuvable");
  return { org, quote };
}

const refresh = (path: string) => {
  revalidatePath("/facturation");
  revalidatePath(path);
};

/* ---------- Facturation d'une session ---------- */

/**
 * Crée des factures brouillon pour toutes les inscriptions actives non facturées.
 * Une facture par payeur : financeur (subrogation) pour la part prise en charge,
 * entreprise (ou stagiaire particulier) pour le reste.
 */
export async function invoiceSession(sessionId: string): Promise<void> {
  const org = await getCurrentOrganization();
  const session = await db.session.findFirst({
    where: { id: sessionId, organizationId: org.id },
    include: {
      program: true,
      enrollments: { where: { invoiced: false, status: { in: ["PRE_REGISTERED", "CONFIRMED"] } }, include: { learner: true } },
    },
  });
  if (!session) throw new Error("Session introuvable");

  type Line = { label: string; unitPrice: number; enrollmentId: string };
  const groups = new Map<string, { payer: { companyId?: string; funderId?: string; learnerId?: string }; lines: Line[] }>();
  const push = (key: string, payer: { companyId?: string; funderId?: string; learnerId?: string }, line: Line) => {
    const g = groups.get(key) ?? { payer, lines: [] };
    g.lines.push(line);
    groups.set(key, g);
  };
  const vatRate = org.vatExempt ? 0 : Number(session.program.vatRate);

  for (const e of session.enrollments) {
    const price = Number(e.priceExclTax ?? session.priceExclTax ?? session.program.priceExclTax ?? 0);
    const label = `Formation « ${session.program.title} »${dateRange(session)} – ${e.learner.firstName} ${e.learner.lastName}`;
    const funded = e.funderId ? Math.min(price, e.fundedAmount === null ? price : Number(e.fundedAmount)) : 0;
    // Subrogation : une facture par financeur et par bénéficiaire (entreprise ou particulier).
    if (e.funderId && funded > 0)
      push(
        `f:${e.funderId}:${e.companyId ?? `l:${e.learnerId}`}`,
        e.companyId ? { funderId: e.funderId, companyId: e.companyId } : { funderId: e.funderId, learnerId: e.learnerId },
        { label, unitPrice: funded, enrollmentId: e.id },
      );
    const rest = Math.round((price - funded) * 100) / 100;
    if (rest > 0) {
      if (e.companyId) push(`c:${e.companyId}`, { companyId: e.companyId }, { label: funded ? `${label} (reste à charge)` : label, unitPrice: rest, enrollmentId: e.id });
      else push(`l:${e.learnerId}`, { learnerId: e.learnerId }, { label: funded ? `${label} (reste à charge)` : label, unitPrice: rest, enrollmentId: e.id });
    }
  }

  await db.$transaction(async (tx) => {
    for (const g of groups.values()) {
      await tx.invoice.create({
        data: {
          organizationId: org.id,
          sessionId,
          ...g.payer,
          lines: { create: g.lines.map((l, i) => ({ label: l.label, quantity: 1, unitPrice: l.unitPrice, vatRate, position: i, enrollmentId: l.enrollmentId })) },
        },
      });
    }
    await tx.enrollment.updateMany({ where: { id: { in: session.enrollments.map((e) => e.id) } }, data: { invoiced: true } });
  });
  revalidatePath(`/sessions/${sessionId}`);
  redirect(groups.size ? "/facturation" : `/sessions/${sessionId}`);
}

/* ---------- Création manuelle ---------- */

const payerSchema = z.object({ payer: z.string().regex(/^(company|funder|learner):.+$/, "Choisissez un client") });

function payerData(payer: string) {
  const [kind, id] = payer.split(":");
  return kind === "company" ? { companyId: id } : kind === "funder" ? { funderId: id } : { learnerId: id };
}

async function checkPayer(orgId: string, payer: string) {
  const [kind, id] = payer.split(":");
  const where = { id, organizationId: orgId };
  const found =
    kind === "company" ? await db.company.findFirst({ where }) : kind === "funder" ? await db.funder.findFirst({ where }) : await db.learner.findFirst({ where });
  return Boolean(found);
}

export async function createInvoice(_: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = payerSchema.safeParse({ payer: formData.get("payer") });
  if (!parsed.success) return { error: "Choisissez un client" };
  const org = await getCurrentOrganization();
  if (!(await checkPayer(org.id, parsed.data.payer))) return { error: "Client introuvable" };
  const invoice = await db.invoice.create({ data: { organizationId: org.id, ...payerData(parsed.data.payer) } });
  redirect(`/facturation/factures/${invoice.id}`);
}

export async function createQuote(_: BillingState, formData: FormData): Promise<BillingState> {
  const parsed = payerSchema.safeParse({ payer: formData.get("payer") });
  if (!parsed.success) return { error: "Choisissez un client" };
  const org = await getCurrentOrganization();
  if (!(await checkPayer(org.id, parsed.data.payer))) return { error: "Client introuvable" };
  const data = payerData(parsed.data.payer);
  if ("funderId" in data) return { error: "Un devis s'adresse à une entreprise ou à un particulier" };
  const sessionId = String(formData.get("sessionId") ?? "") || null;
  const quote = await db.$transaction(async (tx) => {
    const session = sessionId ? await tx.session.findFirst({ where: { id: sessionId, organizationId: org.id }, include: { program: true } }) : null;
    return tx.quote.create({
      data: {
        organizationId: org.id,
        number: await nextNumber(tx, org.id, "D"),
        validUntil: new Date(Date.now() + 30 * 864e5),
        sessionId: session?.id,
        ...data,
        lines: session
          ? {
              create: [{
                label: `Formation « ${session.program.title} »${dateRange(session)}`,
                quantity: 1,
                unitPrice: Number(session.priceExclTax ?? session.program.priceExclTax ?? 0),
                vatRate: org.vatExempt ? 0 : Number(session.program.vatRate),
              }],
            }
          : undefined,
      },
    });
  });
  redirect(`/facturation/devis/${quote.id}`);
}

/* ---------- Lignes (brouillons) ---------- */

function parseLine(formData: FormData) {
  const label = String(formData.get("label") ?? "").trim();
  const quantity = num(formData.get("quantity"));
  const unitPrice = num(formData.get("unitPrice"));
  const vatRate = num(formData.get("vatRate") || "20");
  if (!label) return { error: "Libellé obligatoire" };
  if (!(quantity > 0) || Number.isNaN(unitPrice) || Number.isNaN(vatRate)) return { error: "Quantité, prix ou TVA invalide" };
  return { line: { label, quantity, unitPrice, vatRate } };
}

export async function addInvoiceLine(id: string, _: BillingState, formData: FormData): Promise<BillingState> {
  const { org, invoice } = await ownedInvoice(id);
  if (invoice.status !== "DRAFT") return { error: "Une facture émise ne peut plus être modifiée : faites un avoir." };
  const { line, error } = parseLine(formData);
  if (error || !line) return { error };
  await db.invoiceLine.create({ data: { ...line, vatRate: org.vatExempt ? 0 : line.vatRate, invoiceId: id, position: invoice.lines.length } });
  refresh(`/facturation/factures/${id}`);
  return {};
}

export async function deleteInvoiceLine(id: string, lineId: string) {
  const { invoice } = await ownedInvoice(id);
  if (invoice.status !== "DRAFT") return;
  const line = invoice.lines.find((l) => l.id === lineId);
  if (!line) return;
  await db.$transaction([
    db.invoiceLine.delete({ where: { id: lineId } }),
    ...(line.enrollmentId ? [db.enrollment.update({ where: { id: line.enrollmentId }, data: { invoiced: false } })] : []),
  ]);
  refresh(`/facturation/factures/${id}`);
}

export async function addQuoteLine(id: string, _: BillingState, formData: FormData): Promise<BillingState> {
  const { org, quote } = await ownedQuote(id);
  if (quote.status !== "DRAFT") return { error: "Seul un devis brouillon peut être modifié" };
  const { line, error } = parseLine(formData);
  if (error || !line) return { error };
  await db.invoiceLine.create({ data: { ...line, vatRate: org.vatExempt ? 0 : line.vatRate, quoteId: id, position: quote.lines.length } });
  refresh(`/facturation/devis/${id}`);
  return {};
}

export async function deleteQuoteLine(id: string, lineId: string) {
  const { quote } = await ownedQuote(id);
  if (quote.status !== "DRAFT") return;
  await db.invoiceLine.deleteMany({ where: { id: lineId, quoteId: id } });
  refresh(`/facturation/devis/${id}`);
}

export async function saveNotes(kind: "invoice" | "quote", id: string, formData: FormData) {
  const notes = String(formData.get("notes") ?? "").trim() || null;
  if (kind === "invoice") {
    const { invoice } = await ownedInvoice(id);
    if (invoice.status !== "DRAFT") return;
    await db.invoice.update({ where: { id }, data: { notes } });
    refresh(`/facturation/factures/${id}`);
  } else {
    await ownedQuote(id);
    await db.quote.update({ where: { id }, data: { notes } });
    refresh(`/facturation/devis/${id}`);
  }
}

/* ---------- Cycle de vie des factures ---------- */

/** Émet la facture : numéro définitif (séquence continue), date d'émission et échéance. */
export async function issueInvoice(id: string): Promise<BillingState> {
  const { org, invoice } = await ownedInvoice(id);
  if (invoice.status !== "DRAFT") return { error: "Facture déjà émise" };
  if (!invoice.lines.length) return { error: "Ajoutez au moins une ligne avant d'émettre la facture" };
  const now = new Date();
  const issued = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${org.id}))`;
    return tx.invoice.update({
      where: { id },
      data: {
        number: await nextNumber(tx, org.id, invoice.isCreditNote ? "AV" : "F"),
        status: invoice.isCreditNote ? "PAID" : "SENT",
        issuedAt: now,
        dueAt: invoice.isCreditNote ? null : new Date(now.getTime() + org.paymentTermDays * 864e5),
      },
    });
  });
  const t = totals(invoice.lines, org.vatExempt);
  emit(org.id, "invoice.issued", {
    id, number: issued.number, isCreditNote: invoice.isCreditNote, companyId: invoice.companyId, funderId: invoice.funderId, learnerId: invoice.learnerId,
    totalExclTax: t.ht, totalInclTax: t.ttc, issuedAt: issued.issuedAt, dueAt: issued.dueAt,
  });
  refresh(`/facturation/factures/${id}`);
  return {};
}

export async function deleteDraftInvoice(id: string) {
  const { invoice } = await ownedInvoice(id);
  if (invoice.status !== "DRAFT") throw new Error("Seul un brouillon peut être supprimé");
  const enrollmentIds = invoice.lines.map((l) => l.enrollmentId).filter((x): x is string => Boolean(x));
  await db.$transaction([
    db.enrollment.updateMany({ where: { id: { in: enrollmentIds } }, data: { invoiced: false } }),
    db.invoice.delete({ where: { id } }),
  ]);
  revalidatePath("/facturation");
  redirect("/facturation");
}

async function syncPaymentStatus(id: string) {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id }, include: { lines: true, payments: true, organization: true } });
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED" || invoice.isCreditNote) return;
  const { ttc } = totals(invoice.lines, invoice.organization.vatExempt);
  const paid = paidAmount(invoice.payments);
  await db.invoice.update({ where: { id }, data: { status: paid <= 0 ? "SENT" : paid + 0.005 >= ttc ? "PAID" : "PARTIALLY_PAID" } });
}

export async function addPayment(id: string, _: BillingState, formData: FormData): Promise<BillingState> {
  const { org, invoice } = await ownedInvoice(id);
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED" || invoice.isCreditNote) return { error: "Émettez la facture avant d'enregistrer un paiement" };
  const amount = num(formData.get("amount"));
  const date = String(formData.get("paidAt") ?? "");
  const method = z.enum(["TRANSFER", "CHECK", "CARD", "CASH", "OTHER"]).safeParse(formData.get("method"));
  if (!(amount > 0)) return { error: "Montant invalide" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Date invalide" };
  const payment = await db.payment.create({
    data: { invoiceId: id, amount, paidAt: new Date(`${date}T12:00:00Z`), method: method.success ? method.data : "OTHER", reference: String(formData.get("reference") ?? "").trim() || null },
  });
  await syncPaymentStatus(id);
  emit(org.id, "payment.received", { id: payment.id, invoiceId: id, invoiceNumber: invoice.number, amount, paidAt: payment.paidAt, method: payment.method });
  refresh(`/facturation/factures/${id}`);
  return {};
}

export async function deletePayment(id: string, paymentId: string) {
  await ownedInvoice(id);
  await db.payment.deleteMany({ where: { id: paymentId, invoiceId: id } });
  await syncPaymentStatus(id);
  refresh(`/facturation/factures/${id}`);
}

/** Avoir total : reprend les lignes en négatif et annule la facture d'origine. */
export async function createCreditNote(id: string) {
  const { org, invoice } = await ownedInvoice(id);
  if (invoice.status === "DRAFT" || invoice.isCreditNote || invoice.status === "CANCELLED") return;
  const enrollmentIds = invoice.lines.map((l) => l.enrollmentId).filter((x): x is string => Boolean(x));
  const credit = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${org.id}))`;
    const now = new Date();
    const created = await tx.invoice.create({
      data: {
        organizationId: org.id,
        isCreditNote: true,
        creditedInvoiceId: invoice.id,
        number: await nextNumber(tx, org.id, "AV"),
        status: "PAID",
        issuedAt: now,
        companyId: invoice.companyId,
        funderId: invoice.funderId,
        learnerId: invoice.learnerId,
        sessionId: invoice.sessionId,
        notes: `Avoir sur la facture ${invoice.number}`,
        lines: { create: invoice.lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: -Number(l.unitPrice), vatRate: l.vatRate, position: l.position })) },
      },
    });
    await tx.invoice.update({ where: { id }, data: { status: "CANCELLED" } });
    await tx.enrollment.updateMany({ where: { id: { in: enrollmentIds } }, data: { invoiced: false } });
    return created;
  });
  revalidatePath("/facturation");
  redirect(`/facturation/factures/${credit.id}`);
}

/* ---------- Devis ---------- */

export async function setQuoteStatus(id: string, status: "SENT" | "ACCEPTED" | "REFUSED" | "DRAFT") {
  const { quote } = await ownedQuote(id);
  if (quote.invoiceId) return;
  await db.quote.update({ where: { id }, data: { status, acceptedAt: status === "ACCEPTED" ? new Date() : null } });
  if (status === "ACCEPTED" && quote.status !== "ACCEPTED") emit(quote.organizationId, "quote.accepted", { id, number: quote.number, companyId: quote.companyId, learnerId: quote.learnerId, via: "back-office" });
  refresh(`/facturation/devis/${id}`);
}

export async function convertQuote(id: string) {
  const { org, quote } = await ownedQuote(id);
  if (quote.invoiceId) redirect(`/facturation/factures/${quote.invoiceId}`);
  if (!quote.lines.length) return;
  const invoice = await db.$transaction(async (tx) => {
    const inv = await tx.invoice.create({
      data: {
        organizationId: org.id,
        companyId: quote.companyId,
        learnerId: quote.learnerId,
        sessionId: quote.sessionId,
        notes: `Selon devis ${quote.number}`,
        lines: { create: quote.lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: l.unitPrice, vatRate: l.vatRate, position: l.position })) },
      },
    });
    await tx.quote.update({ where: { id }, data: { invoiceId: inv.id, status: "ACCEPTED", acceptedAt: quote.acceptedAt ?? new Date() } });
    return inv;
  });
  revalidatePath("/facturation");
  redirect(`/facturation/factures/${invoice.id}`);
}

export async function deleteQuote(id: string) {
  const { quote } = await ownedQuote(id);
  if (quote.status !== "DRAFT") throw new Error("Seul un devis brouillon peut être supprimé");
  await db.quote.delete({ where: { id } });
  revalidatePath("/facturation");
  redirect("/facturation?onglet=devis");
}
