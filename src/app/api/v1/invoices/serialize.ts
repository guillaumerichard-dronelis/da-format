import type { Prisma } from "@prisma/client";
import { paidAmount, totals } from "@/lib/billing";
import type { invoiceSelect } from "@/lib/api-serializers";

export function invoiceJson(i: Prisma.InvoiceGetPayload<{ select: typeof invoiceSelect }>, vatExempt: boolean) {
  const t = totals(i.lines, vatExempt);
  const paid = paidAmount(i.payments);
  return {
    ...i,
    lines: i.lines.map((l) => ({ label: l.label, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice), vatRate: vatExempt ? 0 : Number(l.vatRate) })),
    payments: i.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    totalExclTax: t.ht, totalVat: t.vat, totalInclTax: t.ttc, paidAmount: paid, balance: i.isCreditNote || i.status === "CANCELLED" ? 0 : Math.round((t.ttc - paid) * 100) / 100,
  };
}
