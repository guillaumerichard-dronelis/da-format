import type { Prisma } from "@prisma/client";

export type LineLike = { quantity: unknown; unitPrice: unknown; vatRate: unknown };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function lineTotal(l: LineLike) {
  return round2(Number(l.quantity) * Number(l.unitPrice));
}

/** Totaux HT, TVA et TTC. Un organisme exonéré (art. 261-4-4° a du CGI) ne facture pas de TVA. */
export function totals(lines: LineLike[], vatExempt: boolean) {
  const ht = round2(lines.reduce((s, l) => s + lineTotal(l), 0));
  const vat = vatExempt ? 0 : round2(lines.reduce((s, l) => s + lineTotal(l) * (Number(l.vatRate) / 100), 0));
  return { ht, vat, ttc: round2(ht + vat) };
}

export function paidAmount(payments: { amount: unknown }[]) {
  return round2(payments.reduce((s, p) => s + Number(p.amount), 0));
}

/**
 * Numéro suivant d'une séquence continue par organisme et par année :
 * F-2026-0001 (factures), AV-2026-0001 (avoirs), D-2026-0001 (devis).
 */
export async function nextNumber(
  tx: Prisma.TransactionClient,
  organizationId: string,
  prefix: "F" | "AV" | "D",
  year = new Date().getFullYear(),
) {
  const start = `${prefix}-${year}-`;
  const where = { organizationId, number: { startsWith: start } };
  const last =
    prefix === "D"
      ? await tx.quote.findFirst({ where, orderBy: { number: "desc" }, select: { number: true } })
      : await tx.invoice.findFirst({ where, orderBy: { number: "desc" }, select: { number: true } });
  const n = last?.number ? Number(last.number.slice(start.length)) + 1 : 1;
  return `${start}${String(n).padStart(4, "0")}`;
}

export const invoiceStatuses = [
  { value: "DRAFT", label: "Brouillon", color: "bg-slate-100 text-slate-600" },
  { value: "SENT", label: "Émise", color: "bg-sky-100 text-sky-700" },
  { value: "PARTIALLY_PAID", label: "Partiellement payée", color: "bg-amber-100 text-amber-700" },
  { value: "PAID", label: "Payée", color: "bg-brand-100 text-brand-700" },
  { value: "CANCELLED", label: "Annulée", color: "bg-red-100 text-red-700" },
];

export const quoteStatuses = [
  { value: "DRAFT", label: "Brouillon", color: "bg-slate-100 text-slate-600" },
  { value: "SENT", label: "Envoyé", color: "bg-sky-100 text-sky-700" },
  { value: "ACCEPTED", label: "Accepté", color: "bg-brand-100 text-brand-700" },
  { value: "REFUSED", label: "Refusé", color: "bg-red-100 text-red-700" },
];

export const paymentMethods = [
  { value: "TRANSFER", label: "Virement" },
  { value: "CHECK", label: "Chèque" },
  { value: "CARD", label: "Carte bancaire" },
  { value: "CASH", label: "Espèces" },
  { value: "OTHER", label: "Autre" },
];

type Payer = {
  company?: { name: string } | null;
  funder?: { name: string } | null;
  learner?: { firstName: string; lastName: string } | null;
};

export function payerName(p: Payer) {
  if (p.funder) return p.funder.name;
  if (p.company) return p.company.name;
  if (p.learner) return `${p.learner.firstName} ${p.learner.lastName}`;
  return "—";
}

export const VAT_EXEMPT_MENTION = "Exonération de TVA, article 261.4.4° a du Code général des impôts.";
