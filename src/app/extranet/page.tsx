import Link from "next/link";
import { db } from "@/lib/db";
import { EXTRANET_ROLES, requireUser } from "@/lib/auth";
import { ClientHome } from "./client-home";
import { canSign } from "@/lib/attendance";
import { SignaturePad } from "@/components/signature-pad";
import { learnerSign } from "./actions";
import { date, day, time } from "./format";

export default async function ExtranetHome() {
  const user = await requireUser(EXTRANET_ROLES);
  if (user.role === "CLIENT") return <ClientHome companyId={user.companyId} />;
  return user.role === "LEARNER" ? <LearnerHome learnerId={user.learnerId} /> : <TrainerHome trainerId={user.trainerId} />;
}

async function LearnerHome({ learnerId }: { learnerId: string | null }) {
  if (!learnerId) return <p>Votre compte n&apos;est rattaché à aucune fiche stagiaire.</p>;
  const enrollments = await db.enrollment.findMany({
    where: { learnerId, status: { in: ["PRE_REGISTERED", "CONFIRMED"] }, session: { status: { not: "CANCELLED" } } },
    include: {
      session: {
        include: {
          program: true,
          slots: { orderBy: { startsAt: "asc" }, include: { attendances: { where: { learnerId } } } },
          trainers: { include: { trainer: true } },
          surveys: { where: { isOpen: true, type: { not: "TRAINER" }, responses: { none: { learnerId } } } },
        },
      },
    },
    orderBy: { session: { startDate: "desc" } },
  });
  const now = new Date();
  const toSign = enrollments.flatMap((e) => e.session.slots.filter((s) => canSign(s, now) && !s.attendances.some((a) => a.signature)).map((s) => ({ s, e })));

  return (
    <>
      <h1 className="text-2xl font-semibold">Mes formations</h1>
      {enrollments.flatMap((e) => e.session.surveys.map((sv) => (
        <Link key={sv.id} href={`/extranet/evaluation/${sv.id}`} className="block rounded-lg border-2 border-amber-400 bg-white p-4 hover:bg-amber-50">
          <span className="font-semibold">{sv.title}</span> à compléter · {e.session.program.title}
        </Link>
      )))}
      {toSign.map(({ s, e }) => (
        <section key={s.id} className="space-y-3 rounded-lg border-2 border-brand-500 bg-white p-5">
          <h2 className="font-semibold">Émargement : {e.session.program.title}</h2>
          <p className="text-sm">{day(s.startsAt)}, de {time(s.startsAt)} à {time(s.endsAt)}. Signez ci-dessous pour attester de votre présence.</p>
          <SignaturePad action={learnerSign.bind(null, s.id)} />
        </section>
      ))}
      {enrollments.map((e) => {
        const ended = e.session.endDate && e.session.endDate < now;
        const doc = (d: string, label: string) => (
          <a href={`/extranet/documents/${e.id}/${d}`} target="_blank" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">{label}</a>
        );
        return (
          <section key={e.id} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-lg font-semibold">{e.session.program.title}</h2>
              <p className="text-sm text-slate-500">
                Du {date(e.session.startDate)} au {date(e.session.endDate)} · {e.session.isRemote ? "À distance" : e.session.location ?? "Lieu à préciser"}
                {e.session.trainers.length > 0 && ` · Formateur : ${e.session.trainers.map((t) => `${t.trainer.firstName} ${t.trainer.lastName}`).join(", ")}`}
              </p>
            </div>
            <ul className="text-sm">
              {e.session.slots.map((s) => {
                const a = s.attendances[0];
                return (
                  <li key={s.id} className="flex justify-between border-t border-slate-100 py-1.5">
                    <span className="capitalize">{day(s.startsAt)}, {time(s.startsAt)} – {time(s.endsAt)}</span>
                    <span className={a?.signature ? "text-brand-700" : a && !a.present ? "text-red-600" : "text-slate-400"}>
                      {a?.signature ? "Signé" : a && !a.present ? "Absent" : s.endsAt < now ? "Non signé" : "À venir"}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-2">
              {doc("programme", "Programme")}
              {doc("convocation", "Convocation")}
              {ended && doc("certificat-realisation", "Certificat de réalisation")}
              {ended && doc("attestation", "Attestation de fin de formation")}
            </div>
          </section>
        );
      })}
      {enrollments.length === 0 && <p className="text-slate-500">Aucune formation pour le moment.</p>}
    </>
  );
}

async function TrainerHome({ trainerId }: { trainerId: string | null }) {
  if (!trainerId) return <p>Votre compte n&apos;est rattaché à aucune fiche formateur.</p>;
  const sessions = await db.session.findMany({
    where: { trainers: { some: { trainerId } }, status: { not: "CANCELLED" } },
    include: { program: true, slots: { orderBy: { startsAt: "asc" } }, surveys: { where: { isOpen: true, type: "TRAINER", responses: { none: { trainerId } } } }, _count: { select: { enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } } } },
    orderBy: { startDate: { sort: "desc", nulls: "last" } },
  });
  const now = new Date();
  return (
    <>
      <h1 className="text-2xl font-semibold">Mes sessions</h1>
      {sessions.map((s) => {
        const today = s.slots.some((sl) => canSign(sl, now));
        return (
          <Link key={s.id} href={`/extranet/session/${s.id}`} className={`block rounded-lg border bg-white p-5 hover:bg-slate-50 ${today ? "border-2 border-brand-500" : "border-slate-200"}`}>
            <div className="flex justify-between">
              <h2 className="font-semibold">{s.program.title}</h2>
              <span className="flex gap-2">
                {s.surveys.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">Bilan à compléter</span>}
                {today && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">Émargement ouvert</span>}
              </span>
            </div>
            <p className="text-sm text-slate-500">
              Du {date(s.startDate)} au {date(s.endDate)} · {s.isRemote ? "À distance" : s.location ?? "Lieu à préciser"} · {s._count.enrollments} stagiaire{s._count.enrollments > 1 ? "s" : ""}
            </p>
          </Link>
        );
      })}
      {sessions.length === 0 && <p className="text-slate-500">Aucune session pour le moment.</p>}
    </>
  );
}
