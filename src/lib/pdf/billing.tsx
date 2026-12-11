import { Text, View } from "@react-pdf/renderer";
import type { Organization } from "@prisma/client";
import { VAT_EXEMPT_MENTION, lineTotal, paidAmount, paymentMethods, totals } from "@/lib/billing";
import { Doc, DocPage, fmtDate, fmtEuros, s } from "./layout";

type Party = { name: string; lines: string[] };
type Line = { id: string; label: string; quantity: unknown; unitPrice: unknown; vatRate: unknown };

export type BillingPdfProps = {
  kind: "invoice" | "creditNote" | "quote" | "draft";
  organization: Organization;
  number: string | null;
  issuedAt: Date | null;
  dueAt?: Date | null;
  validUntil?: Date | null;
  client: Party;
  onBehalfOf?: string | null;
  lines: Line[];
  notes?: string | null;
  payments?: { paidAt: Date; amount: unknown; method: string }[];
  reference?: string | null;
};

const titles = { invoice: "Facture", creditNote: "Avoir", quote: "Devis", draft: "Facture (brouillon, sans valeur)" };

export function BillingPdf(p: BillingPdfProps) {
  const o = p.organization;
  const t = totals(p.lines, o.vatExempt);
  const paid = p.payments ? paidAmount(p.payments) : 0;
  const cols = o.vatExempt ? [56, 10, 17, 17] : [48, 9, 15, 10, 18];
  const cell = (w: number, right = false) => ({ width: `${w}%`, padding: 4, textAlign: right ? ("right" as const) : ("left" as const) });

  return (
    <Doc title={`${titles[p.kind]} ${p.number ?? ""}`}>
      <DocPage session={{ organization: o }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 20 }}>
          <View>
            <Text style={{ fontSize: 18, fontFamily: "Helvetica-Bold" }}>{titles[p.kind]}</Text>
            {p.number && <Text style={s.bold}>N° {p.number}</Text>}
            <Text>Date : {fmtDate(p.issuedAt ?? new Date())}</Text>
            {p.dueAt && <Text>Échéance : {fmtDate(p.dueAt)}</Text>}
            {p.validUntil && <Text>Valable jusqu&apos;au : {fmtDate(p.validUntil)}</Text>}
            {p.reference && <Text>{p.reference}</Text>}
          </View>
          <View style={{ width: "45%", borderWidth: 1, borderColor: "#cbd5e1", padding: 10 }}>
            <Text style={s.small}>{p.kind === "quote" ? "Destinataire" : "Facturé à"}</Text>
            <Text style={s.bold}>{p.client.name}</Text>
            {p.client.lines.map((l, i) => <Text key={i}>{l}</Text>)}
            {p.onBehalfOf && <Text style={[s.small, { marginTop: 4 }]}>Pour le compte de : {p.onBehalfOf}</Text>}
          </View>
        </View>

        <View style={[s.row, s.th, { borderBottomWidth: 1, borderBottomColor: "#94a3b8" }]}>
          <Text style={cell(cols[0])}>Désignation</Text>
          <Text style={cell(cols[1], true)}>Qté</Text>
          <Text style={cell(cols[2], true)}>P.U. HT</Text>
          {!o.vatExempt && <Text style={cell(cols[3], true)}>TVA</Text>}
          <Text style={cell(cols[cols.length - 1], true)}>Total HT</Text>
        </View>
        {p.lines.map((l) => (
          <View key={l.id} style={[s.row, { borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" }]} wrap={false}>
            <Text style={cell(cols[0])}>{l.label}</Text>
            <Text style={cell(cols[1], true)}>{Number(l.quantity).toLocaleString("fr-FR")}</Text>
            <Text style={cell(cols[2], true)}>{fmtEuros(l.unitPrice)}</Text>
            {!o.vatExempt && <Text style={cell(cols[3], true)}>{Number(l.vatRate).toLocaleString("fr-FR")} %</Text>}
            <Text style={cell(cols[cols.length - 1], true)}>{fmtEuros(lineTotal(l))}</Text>
          </View>
        ))}

        <View style={{ alignSelf: "flex-end", width: "45%", marginTop: 12 }} wrap={false}>
          {[
            ["Total HT", fmtEuros(t.ht)],
            ["TVA", o.vatExempt ? "Exonérée" : fmtEuros(t.vat)],
            ["Total TTC", fmtEuros(t.ttc)],
            ...(p.payments && paid > 0 ? [["Déjà réglé", fmtEuros(paid)], ["Reste à payer", fmtEuros(t.ttc - paid)]] : []),
          ].map(([k, v], i) => (
            <View key={k} style={[s.row, { justifyContent: "space-between", paddingVertical: 2 }, i === 2 ? { borderTopWidth: 1, borderTopColor: "#94a3b8" } : {}]}>
              <Text style={i === 2 ? s.bold : {}}>{k}</Text>
              <Text style={i === 2 ? s.bold : {}}>{v}</Text>
            </View>
          ))}
        </View>

        {o.vatExempt && <Text style={[s.small, { marginTop: 10 }]}>{VAT_EXEMPT_MENTION}</Text>}
        {p.notes && <Text style={{ marginTop: 10 }}>{p.notes}</Text>}

        {p.payments && p.payments.length > 0 && (
          <View style={{ marginTop: 10 }}>
            <Text style={s.bold}>Règlements reçus</Text>
            {p.payments.map((pay, i) => (
              <Text key={i}>{fmtDate(pay.paidAt)} : {fmtEuros(pay.amount)} ({paymentMethods.find((m) => m.value === pay.method)?.label})</Text>
            ))}
          </View>
        )}

        <View style={{ marginTop: 18 }} wrap={false}>
          {p.kind === "quote" ? (
            <>
              <Text style={s.p}>Bon pour accord : date, signature et cachet du client, précédés de la mention « Bon pour accord ».</Text>
              <View style={[s.signBox, { width: "50%" }]} />
            </>
          ) : p.kind !== "creditNote" ? (
            <>
              <Text style={s.small}>
                Paiement à réception{p.dueAt ? `, au plus tard le ${fmtDate(p.dueAt)}` : ""}. Pas d&apos;escompte pour paiement anticipé.
                En cas de retard, pénalités au taux de 3 fois le taux d&apos;intérêt légal et, pour les professionnels, indemnité forfaitaire
                pour frais de recouvrement de 40 € (articles L.441-10 et D.441-5 du Code de commerce).
              </Text>
              {o.iban && <Text style={[s.small, { marginTop: 4 }]}>Règlement par virement : IBAN {o.iban.replace(/(.{4})/g, "$1 ").trim()}{o.bic ? ` · BIC ${o.bic}` : ""}</Text>}
            </>
          ) : null}
        </View>
      </DocPage>
    </Doc>
  );
}

type PartySource = {
  company?: { name: string; address: string | null; postalCode: string | null; city: string | null; siret: string | null } | null;
  funder?: { name: string; address: string | null } | null;
  learner?: { firstName: string; lastName: string; email: string | null } | null;
};

export function partyOf(x: PartySource): Party {
  if (x.funder) return { name: x.funder.name, lines: [x.funder.address].filter(Boolean) as string[] };
  if (x.company)
    return {
      name: x.company.name,
      lines: [x.company.address, [x.company.postalCode, x.company.city].filter(Boolean).join(" "), x.company.siret ? `SIRET ${x.company.siret}` : null].filter(Boolean) as string[],
    };
  if (x.learner) return { name: `${x.learner.firstName} ${x.learner.lastName}`, lines: [x.learner.email].filter(Boolean) as string[] };
  return { name: "—", lines: [] };
}
