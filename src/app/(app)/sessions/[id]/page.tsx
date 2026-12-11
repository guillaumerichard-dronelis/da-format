import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatEuros } from "@/lib/format";
import { enrollmentStatuses, label } from "@/lib/session-labels";
import { EnrollmentForm, SessionForm, SlotForm } from "../forms";
import { StatusBadge } from "../status-badge";
import { SessionElearning } from "./elearning-section";
import { invoiceSession } from "../../facturation/actions";
import { surveyTypes, typeInfo } from "@/lib/surveys";
import {
  addEnrollment, addSlot, setAttendance, createSurvey, toggleSurvey, deleteSurvey, addTrainer, deleteSession, deleteSlot, removeEnrollment, removeTrainer, setEnrollmentStatus, updateSession,
} from "../actions";

const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const session = await db.session.findFirst({
    where: { id, organizationId: org.id },
    include: {
      program: true,
      slots: { orderBy: { startsAt: "asc" }, include: { attendances: true } },
      trainers: { include: { trainer: true } },
      surveys: { include: { _count: { select: { responses: true } } }, orderBy: { createdAt: "asc" } },
      enrollments: { include: { learner: true, company: true, funder: true }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!session) notFound();

  const where = { organizationId: org.id };
  const [programs, companies, trainers, learners, funders] = await Promise.all([
    db.program.findMany({ where, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.company.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.trainer.findMany({ where, orderBy: { lastName: "asc" } }),
    db.learner.findMany({ where, orderBy: { lastName: "asc" }, include: { company: { select: { name: true } } } }),
    db.funder.findMany({ where, orderBy: { name: "asc" } }),
  ]);

  const plannedHours = session.slots.reduce((h, s) => h + (s.endsAt.getTime() - s.startsAt.getTime()) / 36e5, 0);
  const programHours = Number(session.program.durationHours);
  const active = session.enrollments.filter((e) => e.status === "PRE_REGISTERED" || e.status === "CONFIRMED").length;
  const enrolledIds = new Set(session.enrollments.map((e) => e.learnerId));
  const assignedIds = new Set(session.trainers.map((t) => t.trainerId));

  return (
    <div className="space-y-8">
      <div>
        <Link href="/sessions" className="text-sm text-slate-500 hover:underline">← Sessions</Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{session.program.title}</h1>
          <StatusBadge status={session.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {active} inscrit{active > 1 ? "s" : ""}{session.maxLearners ? ` sur ${session.maxLearners} places` : ""} · {plannedHours.toLocaleString("fr-FR")} h planifiées sur {programHours.toLocaleString("fr-FR")} h prévues · {formatEuros(session.priceExclTax)} HT par stagiaire
        </p>
      </div>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Créneaux</h2>
        {plannedHours !== programHours && session.slots.length > 0 && (
          <p className="text-sm text-amber-700">Le planning ne correspond pas à la durée de la formation ({programHours.toLocaleString("fr-FR")} h).</p>
        )}
        <ul className="divide-y divide-slate-100 text-sm">
          {session.slots.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2">
              <span>
                <span className="capitalize">{dayFmt.format(s.startsAt)}</span>, {timeFmt.format(s.startsAt)} à {timeFmt.format(s.endsAt)}
                {s.isRemote && <span className="ml-2 rounded bg-sky-50 px-1.5 text-xs text-sky-700">à distance</span>}
              </span>
              <form action={deleteSlot.bind(null, session.id, s.id)}><button className="text-xs text-red-600 hover:underline">Retirer</button></form>
            </li>
          ))}
          {session.slots.length === 0 && <li className="py-2 text-slate-500">Aucun créneau planifié.</li>}
        </ul>
        <SlotForm action={addSlot.bind(null, session.id)} />
      </section>

      {session.slots.length > 0 && session.enrollments.some((e) => e.status === "PRE_REGISTERED" || e.status === "CONFIRMED") && (
        <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Émargement</h2>
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2 pr-4 font-medium">Stagiaire</th>
                  {session.slots.map((sl) => (
                    <th key={sl.id} className="px-2 py-2 text-xs font-medium">{dayFmt.format(sl.startsAt).split(" ").slice(0, 3).join(" ")}<br />{timeFmt.format(sl.startsAt)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {session.enrollments.filter((e) => e.status === "PRE_REGISTERED" || e.status === "CONFIRMED").map((e) => (
                  <tr key={e.id} className="border-t border-slate-100">
                    <td className="py-2 pr-4">{e.learner.firstName} {e.learner.lastName}</td>
                    {session.slots.map((sl) => {
                      const a = sl.attendances.find((x) => x.learnerId === e.learnerId);
                      return (
                        <td key={sl.id} className="px-2 py-2 text-center text-xs">
                          {a?.signature ? (
                            <span className="text-brand-700" title={`Signé le ${a.signedAt?.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}`}>✍ signé</span>
                          ) : a ? (
                            <form action={setAttendance.bind(null, session.id, sl.id, e.learnerId, "clear")}>
                              <button className={a.present ? "text-brand-700" : "text-red-600"} title="Cliquer pour effacer">{a.present ? "présent" : "absent"}</button>
                            </form>
                          ) : (
                            <span className="flex justify-center gap-1">
                              <form action={setAttendance.bind(null, session.id, sl.id, e.learnerId, "present")}><button className="rounded border border-slate-300 px-1">P</button></form>
                              <form action={setAttendance.bind(null, session.id, sl.id, e.learnerId, "absent")}><button className="rounded border border-slate-300 px-1">A</button></form>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">Les stagiaires et formateurs signent depuis leur extranet. P / A : saisie manuelle de la présence ou de l&apos;absence (sans signature). Les heures réalisées des certificats suivent cet émargement.</p>
        </section>
      )}

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Formateurs</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {session.trainers.map(({ trainer }) => (
            <li key={trainer.id} className="flex items-center justify-between py-2">
              <span>{trainer.firstName} {trainer.lastName}{trainer.isSubcontractor && <span className="ml-2 text-xs text-slate-500">sous-traitant</span>}</span>
              <form action={removeTrainer.bind(null, session.id, trainer.id)}><button className="text-xs text-red-600 hover:underline">Retirer</button></form>
            </li>
          ))}
          {session.trainers.length === 0 && <li className="py-2 text-slate-500">Aucun formateur affecté.</li>}
        </ul>
        <form action={addTrainer.bind(null, session.id)} className="flex items-end gap-3">
          <select name="trainerId" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
            {trainers.filter((t) => !assignedIds.has(t.id)).map((t) => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
          </select>
          <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Affecter</button>
        </form>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Inscriptions</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr><th className="py-2 font-medium">Stagiaire</th><th className="py-2 font-medium">Entreprise</th><th className="py-2 font-medium">Financeur</th><th className="py-2 font-medium">Statut</th><th className="py-2 font-medium">Documents</th><th /></tr>
          </thead>
          <tbody>
            {session.enrollments.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="py-2"><Link href={`/stagiaires/${e.learnerId}`} className="text-brand-700 hover:underline">{e.learner.firstName} {e.learner.lastName}</Link></td>
                <td className="py-2">{e.company?.name ?? "—"}</td>
                <td className="py-2">{e.funder ? `${e.funder.name}${e.fundedAmount !== null ? ` (${formatEuros(e.fundedAmount)})` : ""}` : "—"}{e.invoiced && <span className="ml-2 rounded bg-brand-50 px-1.5 text-xs text-brand-700">facturé</span>}</td>
                <td className="py-2">
                  <form action={setEnrollmentStatus.bind(null, session.id, e.id)} className="flex gap-2">
                    <select name="status" defaultValue={e.status} className="rounded border border-slate-300 bg-white px-2 py-1 text-xs">
                      {enrollmentStatuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    <button className="text-xs text-brand-700 hover:underline">OK</button>
                  </form>
                </td>
                <td className="py-2 text-xs">
                  {(e.status === "PRE_REGISTERED" || e.status === "CONFIRMED") && (
                    <span className="flex gap-2">
                      {!e.companyId && <a target="_blank" className="text-brand-700 hover:underline" href={`/sessions/${session.id}/documents/convention?inscription=${e.id}`}>Contrat</a>}
                      <a target="_blank" className="text-brand-700 hover:underline" href={`/sessions/${session.id}/documents/convocation?inscription=${e.id}`}>Convocation</a>
                      <a target="_blank" className="text-brand-700 hover:underline" href={`/sessions/${session.id}/documents/certificat-realisation?inscription=${e.id}`}>Certificat</a>
                      <a target="_blank" className="text-brand-700 hover:underline" href={`/sessions/${session.id}/documents/attestation?inscription=${e.id}`}>Attestation</a>
                    </span>
                  )}
                </td>
                <td className="py-2 text-right">
                  <form action={removeEnrollment.bind(null, session.id, e.id)}><button className="text-xs text-red-600 hover:underline">Désinscrire</button></form>
                </td>
              </tr>
            ))}
            {session.enrollments.length === 0 && <tr><td colSpan={6} className="py-2 text-slate-500">Aucun inscrit.</td></tr>}
          </tbody>
        </table>
        <EnrollmentForm
          action={addEnrollment.bind(null, session.id)}
          learners={learners.filter((l) => !enrolledIds.has(l.id)).map((l) => ({ value: l.id, label: `${l.lastName} ${l.firstName}${l.company ? ` (${l.company.name})` : ""}` }))}
          funders={funders.map((f) => ({ value: f.id, label: f.name }))}
        />
        {session.enrollments.some((e) => !e.invoiced && (e.status === "PRE_REGISTERED" || e.status === "CONFIRMED")) && (
          <form action={invoiceSession.bind(null, session.id)}>
            <button className="rounded-md border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Facturer les inscriptions non facturées
            </button>
          </form>
        )}
        <p className="text-xs text-slate-500">Statuts : {enrollmentStatuses.map((s) => label(enrollmentStatuses, s.value)).join(", ")}. Une inscription au-delà des places disponibles passe en liste d&apos;attente.</p>
      </section>

      <SessionElearning
        sessionId={session.id}
        organizationId={org.id}
        learners={session.enrollments.filter((e) => e.status === "PRE_REGISTERED" || e.status === "CONFIRMED").map((e) => e.learner)}
      />

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Évaluations</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {session.surveys.map((sv) => {
            const info = typeInfo(sv.type);
            const expected = info.audience === "trainer" ? session.trainers.length : active;
            return (
              <li key={sv.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link href={`/sessions/${session.id}/evaluations/${sv.id}`} className="font-medium text-brand-700 hover:underline">{sv.title}</Link>
                  <span className="ml-2 text-slate-500">{sv._count.responses} / {expected} réponse{sv._count.responses > 1 ? "s" : ""}</span>
                  {!sv.isOpen && <span className="ml-2 rounded bg-slate-100 px-1.5 text-xs text-slate-500">fermé</span>}
                </span>
                <span className="flex gap-3 text-xs">
                  <form action={toggleSurvey.bind(null, session.id, sv.id)}><button className="text-brand-700 hover:underline">{sv.isOpen ? "Fermer" : "Rouvrir"}</button></form>
                  {sv._count.responses === 0 && <form action={deleteSurvey.bind(null, session.id, sv.id)}><button className="text-red-600 hover:underline">Supprimer</button></form>}
                </span>
              </li>
            );
          })}
          {session.surveys.length === 0 && <li className="py-2 text-slate-500">Aucune évaluation.</li>}
        </ul>
        <form action={createSurvey.bind(null, session.id)} className="flex flex-wrap items-end gap-3">
          <select name="type" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
            {surveyTypes.filter((t) => !session.surveys.some((sv) => sv.type === t.value)).map((t) => <option key={t.value} value={t.value}>{t.label} : {t.hint}</option>)}
          </select>
          <button className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Ajouter l&apos;évaluation</button>
        </form>
        <p className="text-xs text-slate-500">Les stagiaires et formateurs répondent depuis leur extranet tant que l&apos;évaluation est ouverte.</p>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Documents</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          {[
            { doc: "programme", label: "Programme" },
            { doc: "emargement", label: "Feuilles d'émargement" },
            { doc: "convocation", label: "Convocations (tous)" },
            { doc: "certificat-realisation", label: "Certificats de réalisation (tous)" },
            { doc: "attestation", label: "Attestations de fin de formation (tous)" },
          ].map((d) => (
            <a key={d.doc} href={`/sessions/${session.id}/documents/${d.doc}`} target="_blank" className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
              {d.label}
            </a>
          ))}
          {[...new Map(session.enrollments.filter((e) => e.company && e.status !== "CANCELLED" && e.status !== "WAITING_LIST").map((e) => [e.companyId, e.company!])).values()].map((c) => (
            <a key={c.id} href={`/sessions/${session.id}/documents/convention?entreprise=${c.id}`} target="_blank" className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
              Convention {c.name}
            </a>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          Les documents par stagiaire sont dans le tableau des inscriptions. Renseignez SIRET et NDA dans les <Link href="/parametres" className="underline">paramètres</Link>.
        </p>
      </section>

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">Informations</h2>
        <SessionForm
          action={updateSession.bind(null, session.id)}
          programs={programs.map((p) => ({ value: p.id, label: p.title }))}
          companies={companies.map((c) => ({ value: c.id, label: c.name }))}
          values={{
            programId: session.programId, type: session.type, status: session.status, companyId: session.companyId,
            reference: session.reference, location: session.location, isRemote: session.isRemote,
            maxLearners: session.maxLearners?.toString() ?? null, priceExclTax: session.priceExclTax?.toString() ?? null,
          }}
          submitLabel="Enregistrer"
        />
        <form action={deleteSession.bind(null, session.id)}><button className="text-sm text-red-600 hover:underline">Supprimer la session</button></form>
      </section>
    </div>
  );
}
