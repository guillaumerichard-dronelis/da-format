import { Image, Text, View } from "@react-pdf/renderer";
import type { EnrollmentDoc, SessionDoc } from "./data";
import { attendedHours, plannedHours, slotHours } from "./data";
import { Doc, DocPage, Field, Lines, fmtDate, fmtDay, fmtEuros, fmtHours, fmtTime, s, tz } from "./layout";

const place = (session: SessionDoc) => (session.isRemote ? "À distance" : session.location || "À préciser");
const period = (session: SessionDoc) =>
  session.startDate ? `du ${fmtDate(session.startDate)} au ${fmtDate(session.endDate)}` : "dates à préciser";
const trainerNames = (session: SessionDoc) =>
  session.trainers.map((t) => `${t.trainer.firstName} ${t.trainer.lastName}`).join(", ") || "À préciser";
const learnerName = (e: EnrollmentDoc) => `${e.learner.firstName} ${e.learner.lastName}`;
const today = () => fmtDate(new Date());

function SlotList({ session }: { session: SessionDoc }) {
  if (!session.slots.length) return <Text style={s.p}>Planning à préciser.</Text>;
  return (
    <View style={{ marginBottom: 6 }}>
      {session.slots.map((sl) => (
        <Text key={sl.id}>
          • {fmtDay(sl.startsAt)}, de {fmtTime(sl.startsAt)} à {fmtTime(sl.endsAt)}
          {sl.isRemote ? " (à distance)" : ""}
        </Text>
      ))}
    </View>
  );
}

function OrgSignature({ session, place: p }: { session: SessionDoc; place?: string }) {
  return (
    <View style={{ marginTop: 24 }}>
      <Text>Fait à {p ?? session.organization.city ?? "—"}, le {today()}</Text>
      <Text style={{ marginTop: 4 }}>Pour {session.organization.name}, cachet et signature :</Text>
    </View>
  );
}

/* ---------- Programme ---------- */

export function ProgramPdf({ session }: { session: SessionDoc }) {
  const p = session.program;
  return (
    <Doc title={`Programme - ${p.title}`}>
      <DocPage session={session}>
        <Text style={s.title}>{p.title}</Text>
        {p.subtitle && <Text style={s.subtitle}>{p.subtitle}</Text>}
        <Field label="Durée" value={`${fmtHours(Number(p.durationHours))}${p.durationDays ? ` (${Number(p.durationDays).toLocaleString("fr-FR")} jours)` : ""}`} />
        <Field label="Dates et lieu" value={`${period(session)}, ${place(session)}`} />
        {p.priceExclTax && <Field label="Tarif" value={`${fmtEuros(session.priceExclTax ?? p.priceExclTax)} HT par stagiaire`} />}
        <Text style={s.h2}>Objectifs pédagogiques</Text>
        <Lines text={p.objectives} />
        <Text style={s.h2}>Public visé</Text>
        <Lines text={p.targetAudience} />
        <Text style={s.h2}>Prérequis</Text>
        <Lines text={p.prerequisites} />
        <Text style={s.h2}>Contenu</Text>
        <Lines text={p.content} />
        <Text style={s.h2}>Méthodes et moyens pédagogiques</Text>
        <Lines text={p.teachingMethods} />
        <Text style={s.h2}>Modalités d&apos;évaluation</Text>
        <Lines text={p.evaluationMethods} />
        <Text style={s.h2}>Accessibilité</Text>
        <Lines text={p.accessibility} />
        {p.accessDelay && <Field label="Délai d'accès" value={p.accessDelay} />}
        <Field label="Formateur(s)" value={trainerNames(session)} />
      </DocPage>
    </Doc>
  );
}

/* ---------- Convention / contrat ---------- */

export type ConventionClient =
  | { kind: "company"; company: NonNullable<EnrollmentDoc["company"]>; enrollments: EnrollmentDoc[] }
  | { kind: "individual"; enrollment: EnrollmentDoc };

export function ConventionPdf({ session, client }: { session: SessionDoc; client: ConventionClient }) {
  const o = session.organization;
  const p = session.program;
  const enrollments = client.kind === "company" ? client.enrollments : [client.enrollment];
  const unit = Number(session.priceExclTax ?? p.priceExclTax ?? 0);
  const totalHT = enrollments.reduce((sum, e) => sum + Number(e.priceExclTax ?? unit), 0);
  const vat = Number(p.vatRate);
  const isCompany = client.kind === "company";
  const title = isCompany ? "Convention de formation professionnelle" : "Contrat de formation professionnelle";
  return (
    <Doc title={title}>
      <DocPage session={session}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.subtitle}>
          {isCompany ? "Articles L.6353-1 et D.6353-1 du Code du travail" : "Articles L.6353-3 à L.6353-7 du Code du travail"}
        </Text>

        <Text style={s.h2}>Entre les soussignés</Text>
        <Text style={s.p}>
          <Text style={s.bold}>{o.name}</Text>
          {o.address ? `, ${o.address}` : ""}
          {o.postalCode || o.city ? `, ${[o.postalCode, o.city].filter(Boolean).join(" ")}` : ""}
          {o.siret ? `, SIRET ${o.siret}` : ""}
          {o.nda ? `, déclaration d'activité n° ${o.nda}` : ""}, ci-après « l&apos;organisme de formation »,
        </Text>
        {client.kind === "company" ? (
          <Text style={s.p}>
            et <Text style={s.bold}>{client.company.name}</Text>
            {client.company.address ? `, ${client.company.address}` : ""}
            {client.company.postalCode || client.company.city ? `, ${[client.company.postalCode, client.company.city].filter(Boolean).join(" ")}` : ""}
            {client.company.siret ? `, SIRET ${client.company.siret}` : ""}, ci-après « le client ».
          </Text>
        ) : (
          <Text style={s.p}>
            et <Text style={s.bold}>{learnerName(client.enrollment)}</Text>
            {client.enrollment.learner.email ? `, ${client.enrollment.learner.email}` : ""}, ci-après « le stagiaire ».
          </Text>
        )}

        <Text style={s.h2}>Article 1 : Objet</Text>
        <Text style={s.p}>
          L&apos;organisme de formation organise l&apos;action de formation suivante : <Text style={s.bold}>{p.title}</Text>. Elle
          entre dans la catégorie des actions de formation prévues à l&apos;article L.6313-1 du Code du travail. Le programme est annexé à la présente {isCompany ? "convention" : "contrat"}.
        </Text>
        <Text style={s.h2}>Article 2 : Objectifs et nature</Text>
        <Lines text={p.objectives} />
        <Text style={s.h2}>Article 3 : Durée, dates et lieu</Text>
        <Text style={s.p}>
          Durée : {fmtHours(plannedHours(session) || Number(p.durationHours))}, {period(session)}. Lieu : {place(session)}.
        </Text>
        <SlotList session={session} />
        <Text style={s.h2}>Article 4 : {isCompany ? "Stagiaires" : "Prérequis"}</Text>
        {isCompany ? (
          <View style={{ marginBottom: 6 }}>
            {enrollments.map((e) => (
              <Text key={e.id}>• {learnerName(e)}{e.learner.jobTitle ? `, ${e.learner.jobTitle}` : ""}</Text>
            ))}
          </View>
        ) : (
          <Lines text={p.prerequisites} />
        )}
        <Text style={s.h2}>Article 5 : Moyens pédagogiques et suivi</Text>
        <Lines text={p.teachingMethods} />
        <Text style={s.p}>
          L&apos;assiduité est attestée par des feuilles d&apos;émargement signées par demi-journée. Les acquis sont évalués selon les
          modalités suivantes :
        </Text>
        <Lines text={p.evaluationMethods} />
        <Text style={s.h2}>Article 6 : Prix</Text>
        <Text style={s.p}>
          Coût pédagogique : {fmtEuros(totalHT)} HT, soit {fmtEuros(totalHT * (1 + vat / 100))} TTC (TVA {vat.toLocaleString("fr-FR")} %),
          pour {enrollments.length} stagiaire{enrollments.length > 1 ? "s" : ""}.
          {enrollments.some((e) => e.funder) ? ` Prise en charge demandée auprès de : ${[...new Set(enrollments.filter((e) => e.funder).map((e) => e.funder!.name))].join(", ")}.` : ""}
        </Text>
        {!isCompany && (
          <>
            <Text style={s.h2}>Article 7 : Délai de rétractation et paiement</Text>
            <Text style={s.p}>
              À compter de la signature du présent contrat, le stagiaire dispose d&apos;un délai de 10 jours pour se rétracter, par lettre
              recommandée avec avis de réception. Aucune somme ne peut être exigée avant l&apos;expiration de ce délai. Il ne peut être payé
              à l&apos;expiration de ce délai une somme supérieure à 30 % du prix ; le solde est échelonné au fur et à mesure du
              déroulement de l&apos;action (article L.6353-6).
            </Text>
          </>
        )}
        <Text style={s.h2}>Article {isCompany ? 7 : 8} : Abandon, dédit et force majeure</Text>
        <Text style={s.p}>
          En cas d&apos;abandon en cours de formation, seules les prestations effectivement dispensées sont dues, au prorata temporis.
          En cas de force majeure dûment reconnue, {isCompany ? "le client" : "le stagiaire"} peut résilier sans frais.
        </Text>
        <Text style={s.h2}>Article {isCompany ? 8 : 9} : Litiges</Text>
        <Text style={s.p}>
          À défaut de règlement amiable, tout litige relève de la compétence du tribunal du ressort du siège de l&apos;organisme de formation.
        </Text>
        <Text style={{ marginTop: 12 }}>Fait en deux exemplaires, à {o.city ?? "—"}, le {today()}</Text>
        <View style={s.signatures} wrap={false}>
          <View style={s.signBox}><Text>Pour l&apos;organisme de formation</Text></View>
          <View style={s.signBox}><Text>{isCompany ? "Pour le client (cachet et signature)" : "Le stagiaire"}</Text></View>
        </View>
      </DocPage>
    </Doc>
  );
}

/* ---------- Convocation ---------- */

export function ConvocationPdf({ session, enrollments }: { session: SessionDoc; enrollments: EnrollmentDoc[] }) {
  return (
    <Doc title="Convocation">
      {enrollments.map((e) => (
        <DocPage key={e.id} session={session}>
          <View style={{ alignItems: "flex-end", marginBottom: 20 }}>
            <Text style={s.bold}>{learnerName(e)}</Text>
            {e.company && <Text>{e.company.name}</Text>}
            {e.learner.email && <Text>{e.learner.email}</Text>}
          </View>
          <Text style={s.title}>Convocation à la formation</Text>
          <Text style={s.subtitle}>{session.program.title}</Text>
          <Text style={s.p}>Bonjour {e.learner.firstName},</Text>
          <Text style={s.p}>
            Nous avons le plaisir de vous confirmer votre inscription à la formation <Text style={s.bold}>{session.program.title}</Text>,
            d&apos;une durée de {fmtHours(plannedHours(session) || Number(session.program.durationHours))}.
          </Text>
          <Field label="Lieu" value={place(session)} />
          <Text style={[s.p, s.bold]}>Planning :</Text>
          <SlotList session={session} />
          <Field label="Formateur(s)" value={trainerNames(session)} />
          {session.program.prerequisites && <Field label="Prérequis" value={session.program.prerequisites} />}
          <Text style={s.p}>
            Merci de vous présenter 10 minutes avant le début de la formation. Le programme et le règlement intérieur sont joints à cette
            convocation. Si vous êtes en situation de handicap et avez besoin d&apos;adaptations, contactez-nous avant le début de la formation
            {session.organization.email ? ` à ${session.organization.email}` : ""}.
          </Text>
          <OrgSignature session={session} />
        </DocPage>
      ))}
    </Doc>
  );
}

/* ---------- Feuille d'émargement ---------- */

const dayKey = (d: Date) => new Intl.DateTimeFormat("fr-CA", { timeZone: tz }).format(d);

export function AttendanceSheetPdf({ session }: { session: SessionDoc }) {
  const days = new Map<string, SessionDoc["slots"]>();
  for (const sl of session.slots) days.set(dayKey(sl.startsAt), [...(days.get(dayKey(sl.startsAt)) ?? []), sl]);
  const nameW = 34;
  return (
    <Doc title="Feuille d'émargement">
      {[...days.values()].map((slots) => {
        const colW = (100 - nameW) / slots.length;
        const row = (label: string, sub: string | null, key: string, who: { learnerId?: string; trainerId?: string }) => (
          <View key={key} style={s.row} wrap={false}>
            <View style={[s.cell, { width: `${nameW}%`, height: 42 }]}>
              <Text style={s.bold}>{label}</Text>
              {sub && <Text style={s.small}>{sub}</Text>}
            </View>
            {slots.map((sl) => {
              const a = sl.attendances.find((x) => (who.learnerId ? x.learnerId === who.learnerId : x.trainerId === who.trainerId));
              return (
                <View key={sl.id} style={[s.cell, { width: `${colW}%`, height: 42, alignItems: "center", justifyContent: "center" }]}>
                  {a?.signature ? (
                    <>
                      {/* eslint-disable-next-line jsx-a11y/alt-text */}
                      <Image src={a.signature} style={{ height: 26, objectFit: "contain" }} />
                      <Text style={{ fontSize: 6, color: "#64748b" }}>signé électroniquement le {fmtDate(a.signedAt)} à {fmtTime(a.signedAt!)}</Text>
                    </>
                  ) : a && !a.present ? (
                    <Text style={{ color: "#b91c1c" }}>Absent</Text>
                  ) : a?.present ? (
                    <Text style={s.small}>Présent (saisie manuelle)</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        );
        return (
          <DocPage key={slots[0].id} session={session}>
            <Text style={s.title}>Feuille d&apos;émargement</Text>
            <Text style={s.subtitle}>
              {session.program.title} · {fmtDay(slots[0].startsAt)} · {place(session)}
            </Text>
            <View style={s.row}>
              <View style={[s.cell, s.th, { width: `${nameW}%` }]}><Text>Participant</Text></View>
              {slots.map((sl) => (
                <View key={sl.id} style={[s.cell, s.th, { width: `${colW}%` }]}>
                  <Text>{fmtTime(sl.startsAt)} - {fmtTime(sl.endsAt)} ({fmtHours(slotHours(sl))})</Text>
                </View>
              ))}
            </View>
            {session.enrollments.map((e) => row(learnerName(e), e.company?.name ?? null, e.id, { learnerId: e.learnerId }))}
            <Text style={[s.h2, { marginTop: 16 }]}>Formateur(s)</Text>
            {session.trainers.map((t) => row(`${t.trainer.firstName} ${t.trainer.lastName}`, null, t.trainerId, { trainerId: t.trainerId }))}
          </DocPage>
        );
      })}
      {days.size === 0 && (
        <DocPage session={session}>
          <Text style={s.title}>Feuille d&apos;émargement</Text>
          <Text style={s.p}>Aucun créneau n&apos;est planifié pour cette session.</Text>
        </DocPage>
      )}
    </Doc>
  );
}

/* ---------- Certificat de réalisation ---------- */

export function CompletionCertificatePdf({ session, enrollments }: { session: SessionDoc; enrollments: EnrollmentDoc[] }) {
  const o = session.organization;
  return (
    <Doc title="Certificat de réalisation">
      {enrollments.map((e) => (
        <DocPage key={e.id} session={session}>
          <Text style={s.title}>Certificat de réalisation</Text>
          <Text style={s.subtitle}>Action concourant au développement des compétences (article L.6313-1 du Code du travail)</Text>
          <Text style={s.p}>
            Je soussigné(e), représentant légal du dispensateur de l&apos;action concourant au développement des compétences{" "}
            <Text style={s.bold}>{o.name}</Text>
            {o.nda ? `, déclaration d'activité n° ${o.nda}` : ""}, atteste que :
          </Text>
          <Text style={[s.p, s.bold, { marginLeft: 12 }]}>{learnerName(e)}</Text>
          {e.company && <Text style={[s.p, { marginLeft: 12 }]}>salarié(e) de l&apos;entreprise {e.company.name}</Text>}
          <Text style={s.p}>a suivi l&apos;action :</Text>
          <Text style={[s.p, s.bold, { marginLeft: 12 }]}>{session.program.title}</Text>
          <Text style={s.p}>Nature de l&apos;action : action de formation.</Text>
          <Text style={s.p}>qui s&apos;est déroulée {period(session)},</Text>
          <Text style={s.p}>
            pour une durée de <Text style={s.bold}>{fmtHours(attendedHours(session, e.learnerId))}</Text>
            {session.isRemote ? " (formation à distance)" : ""}.
          </Text>
          <Text style={[s.p, { marginTop: 10 }]}>
            Sans préjudice des délais imposés par les règles fixées par les financeurs, le bénéficiaire et l&apos;organisme conservent
            l&apos;ensemble des pièces justificatives qui ont permis d&apos;établir le présent certificat pendant une durée de 3 ans à compter
            de la fin de l&apos;année du dernier paiement.
          </Text>
          <OrgSignature session={session} />
        </DocPage>
      ))}
    </Doc>
  );
}

/* ---------- Attestation de fin de formation ---------- */

export function EndOfTrainingPdf({ session, enrollments }: { session: SessionDoc; enrollments: EnrollmentDoc[] }) {
  return (
    <Doc title="Attestation de fin de formation">
      {enrollments.map((e) => (
        <DocPage key={e.id} session={session}>
          <Text style={s.title}>Attestation de fin de formation</Text>
          <Text style={s.subtitle}>Article L.6353-1 du Code du travail</Text>
          <Text style={s.p}>
            {session.organization.name} atteste que <Text style={s.bold}>{learnerName(e)}</Text>
            {e.company ? `, de l'entreprise ${e.company.name},` : ""} a suivi la formation :
          </Text>
          <Text style={[s.p, s.bold, { marginLeft: 12 }]}>{session.program.title}</Text>
          <Field label="Nature de l'action" value="action de formation (article L.6313-1 du Code du travail)" />
          <Field label="Dates" value={period(session)} />
          <Field label="Durée suivie" value={fmtHours(attendedHours(session, e.learnerId))} />
          <Text style={s.h2}>Objectifs de la formation</Text>
          <Lines text={session.program.objectives} />
          <Text style={s.h2}>Résultats de l&apos;évaluation des acquis</Text>
          <Text style={s.p}>Objectifs atteints : [  ] totalement     [  ] partiellement     [  ] non atteints</Text>
          <Text style={s.p}>Modalités d&apos;évaluation : {session.program.evaluationMethods ?? "—"}</Text>
          <OrgSignature session={session} />
        </DocPage>
      ))}
    </Doc>
  );
}
