import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { Organization } from "@prisma/client";

type SessionDoc = { organization: Organization };

export const tz = "Europe/Paris";
export const fmtDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: tz }).format(d) : "—";
export const fmtDay = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(d);
export const fmtTime = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);
export const fmtHours = (h: number) => `${h.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} heure${h > 1 ? "s" : ""}`;
export const fmtEuros = (v: unknown) =>
  v === null || v === undefined ? "—" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(v)).replace(/ /g, " ");

export const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 60, paddingHorizontal: 48, fontSize: 10, fontFamily: "Helvetica", color: "#1e293b" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24, borderBottomWidth: 1, borderBottomColor: "#cbd5e1", paddingBottom: 10 },
  orgName: { fontSize: 13, fontFamily: "Helvetica-Bold", color: "#115a46" },
  small: { fontSize: 8.5, color: "#475569" },
  title: { fontSize: 15, fontFamily: "Helvetica-Bold", textAlign: "center", marginBottom: 4 },
  subtitle: { fontSize: 9, textAlign: "center", color: "#475569", marginBottom: 18 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 12, marginBottom: 4, color: "#115a46" },
  p: { marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, fontSize: 7.5, color: "#64748b", textAlign: "center" },
  signatures: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  signBox: { width: "45%", borderWidth: 1, borderColor: "#cbd5e1", padding: 8, height: 90 },
  row: { flexDirection: "row" },
  cell: { borderWidth: 0.5, borderColor: "#94a3b8", padding: 4 },
  th: { backgroundColor: "#eef7f4", fontFamily: "Helvetica-Bold" },
});

export function OrgHeader({ session }: { session: SessionDoc }) {
  const o = session.organization;
  return (
    <View style={s.header} fixed>
      <View>
        <Text style={s.orgName}>{o.name}</Text>
        {o.address && <Text style={s.small}>{o.address}</Text>}
        {(o.postalCode || o.city) && <Text style={s.small}>{[o.postalCode, o.city].filter(Boolean).join(" ")}</Text>}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        {o.siret && <Text style={s.small}>SIRET : {o.siret}</Text>}
        {o.nda && <Text style={s.small}>Déclaration d&apos;activité n° {o.nda}</Text>}
        {o.email && <Text style={s.small}>{o.email}</Text>}
        {o.phone && <Text style={s.small}>{o.phone}</Text>}
      </View>
    </View>
  );
}

export function Footer({ session }: { session: SessionDoc }) {
  const o = session.organization;
  const nda = o.nda ? `Déclaration d'activité enregistrée sous le n° ${o.nda}. Cet enregistrement ne vaut pas agrément de l'État. ` : "";
  return (
    <Text
      style={s.footer}
      fixed
      render={({ pageNumber, totalPages }) => `${o.legalNotice ? `${o.legalNotice} · ` : ""}${nda}Page ${pageNumber}/${totalPages}`}
    />
  );
}

export function DocPage({ session, children, landscape }: { session: SessionDoc; children: ReactNode; landscape?: boolean }) {
  return (
    <Page size="A4" orientation={landscape ? "landscape" : "portrait"} style={s.page}>
      <OrgHeader session={session} />
      {children}
      <Footer session={session} />
    </Page>
  );
}

export function Doc({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Document title={title} language="fr" creator="DA-Format" producer="DA-Format">
      {children}
    </Document>
  );
}

/** Texte multi-lignes saisi par l'utilisateur, une ligne par paragraphe. */
export function Lines({ text }: { text: string | null | undefined }) {
  if (!text) return <Text style={s.p}>—</Text>;
  return (
    <View>
      {text.split(/\r?\n/).filter((l) => l.trim()).map((l, i) => (
        <Text key={i} style={{ marginBottom: 2 }}>{l.trim().startsWith("-") ? l.trim() : `• ${l.trim()}`}</Text>
      ))}
    </View>
  );
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Text style={s.p}>
      <Text style={s.bold}>{label} : </Text>
      {value}
    </Text>
  );
}
