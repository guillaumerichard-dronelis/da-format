import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate, formatEuros } from "@/lib/format";
import { invoiceStatuses, paidAmount, payerName, quoteStatuses, totals } from "@/lib/billing";
import { Badge } from "./badge";
import { PayerForm } from "./forms";
import { createInvoice, createQuote } from "./actions";
import { payerGroups } from "./payers";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  const { onglet } = await searchParams;
  const tab = onglet === "devis" ? "devis" : "factures";
  const org = await getCurrentOrganization();
  const include = { company: true, funder: true, learner: true, lines: true } as const;

  const tabs = (
    <div className="flex gap-2">
      {[{ k: "factures", l: "Factures et avoirs" }, { k: "devis", l: "Devis" }].map((t) => (
        <Link key={t.k} href={t.k === "devis" ? "/facturation?onglet=devis" : "/facturation"}
          className={`rounded-full px-3 py-1 text-sm ${tab === t.k ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{t.l}</Link>
      ))}
    </div>
  );

  if (tab === "devis") {
    const [quotes, groups, sessions] = await Promise.all([
      db.quote.findMany({ where: { organizationId: org.id }, include: { company: true, learner: true, lines: true }, orderBy: { number: "desc" } }),
      payerGroups(org.id, false),
      db.session.findMany({ where: { organizationId: org.id, status: { not: "CANCELLED" } }, include: { program: true }, orderBy: { startDate: "desc" }, take: 100 }),
    ]);
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Facturation</h1>
        {tabs}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <PayerForm action={createQuote} groups={groups} submitLabel="Nouveau devis"
            sessions={sessions.map((s) => ({ value: s.id, label: `${s.program.title}${s.startDate ? ` (${formatDate(s.startDate)})` : ""}` }))} />
        </div>
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-slate-500">
              <tr><th className="px-4 py-3 font-medium">Numéro</th><th className="px-4 py-3 font-medium">Client</th><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 text-right font-medium">Total HT</th><th className="px-4 py-3 font-medium">Statut</th></tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3"><Link href={`/facturation/devis/${q.id}`} className="font-medium text-brand-700 hover:underline">{q.number}</Link></td>
                  <td className="px-4 py-3">{payerName(q)}</td>
                  <td className="px-4 py-3">{formatDate(q.issuedAt)}</td>
                  <td className="px-4 py-3 text-right">{formatEuros(totals(q.lines, org.vatExempt).ht)}</td>
                  <td className="px-4 py-3"><Badge list={quoteStatuses} value={q.status} /></td>
                </tr>
              ))}
              {quotes.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Aucun devis.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const [invoices, groups] = await Promise.all([
    db.invoice.findMany({ where: { organizationId: org.id }, include: { ...include, payments: true }, orderBy: [{ issuedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }] }),
    payerGroups(org.id),
  ]);
  const now = new Date();
  const issued = invoices.filter((i) => i.status !== "DRAFT" && !i.isCreditNote && i.status !== "CANCELLED");
  const outstanding = issued.reduce((s, i) => s + totals(i.lines, org.vatExempt).ttc - paidAmount(i.payments), 0);
  const overdue = issued.filter((i) => i.status !== "PAID" && i.dueAt && i.dueAt < now);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Facturation</h1>
      {tabs}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="text-sm text-slate-500">Reste à encaisser</div><div className="text-2xl font-semibold">{formatEuros(outstanding)}</div></div>
        <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="text-sm text-slate-500">Factures en retard</div><div className="text-2xl font-semibold">{overdue.length}</div></div>
        <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="text-sm text-slate-500">Brouillons à émettre</div><div className="text-2xl font-semibold">{invoices.filter((i) => i.status === "DRAFT").length}</div></div>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <PayerForm action={createInvoice} groups={groups} submitLabel="Nouvelle facture" />
        <p className="mt-2 text-xs text-slate-500">Pour facturer une session, utilisez le bouton « Facturer les inscriptions » dans la fiche session.</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr><th className="px-4 py-3 font-medium">Numéro</th><th className="px-4 py-3 font-medium">Client</th><th className="px-4 py-3 font-medium">Émise le</th><th className="px-4 py-3 font-medium">Échéance</th><th className="px-4 py-3 text-right font-medium">Total TTC</th><th className="px-4 py-3 text-right font-medium">Reste dû</th><th className="px-4 py-3 font-medium">Statut</th></tr>
          </thead>
          <tbody>
            {invoices.map((i) => {
              const t = totals(i.lines, org.vatExempt).ttc;
              const late = i.status !== "PAID" && i.status !== "DRAFT" && i.status !== "CANCELLED" && i.dueAt && i.dueAt < now;
              return (
                <tr key={i.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/facturation/factures/${i.id}`} className="font-medium text-brand-700 hover:underline">{i.number ?? "Brouillon"}</Link>
                    {i.isCreditNote && <span className="ml-2 text-xs text-slate-500">avoir</span>}
                  </td>
                  <td className="px-4 py-3">{payerName(i)}</td>
                  <td className="px-4 py-3">{formatDate(i.issuedAt)}</td>
                  <td className={`px-4 py-3 ${late ? "font-semibold text-red-600" : ""}`}>{formatDate(i.dueAt)}</td>
                  <td className="px-4 py-3 text-right">{formatEuros(t)}</td>
                  <td className="px-4 py-3 text-right">{i.isCreditNote || i.status === "CANCELLED" || i.status === "DRAFT" ? "—" : formatEuros(t - paidAmount(i.payments))}</td>
                  <td className="px-4 py-3"><Badge list={invoiceStatuses} value={i.status} /></td>
                </tr>
              );
            })}
            {invoices.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">Aucune facture.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
