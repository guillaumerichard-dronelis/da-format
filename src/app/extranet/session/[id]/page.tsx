import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canSign } from "@/lib/attendance";
import { SignaturePad } from "@/components/signature-pad";
import { learnerSignOnTrainerDevice, trainerMarkAbsent, trainerSign } from "../../actions";
import { date, day, time } from "../../format";

export default async function TrainerSessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ signer?: string }> }) {
  const { id } = await params;
  const { signer } = await searchParams;
  const user = await requireUser(["TRAINER"]);
  if (!user.trainerId) notFound();
  const session = await db.session.findFirst({
    where: { id, organizationId: user.organizationId, trainers: { some: { trainerId: user.trainerId } } },
    include: {
      program: true,
      surveys: { where: { isOpen: true, type: "TRAINER" }, include: { responses: { where: { trainerId: user.trainerId } } } },
      slots: { orderBy: { startsAt: "asc" }, include: { attendances: true } },
      enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } }, include: { learner: true }, orderBy: { learner: { lastName: "asc" } } },
    },
  });
  if (!session) notFound();
  const now = new Date();
  const open = session.slots.filter((s) => canSign(s, now));

  return (
    <>
      <div>
        <Link href="/extranet" className="text-sm text-slate-500 hover:underline">← Mes sessions</Link>
        <h1 className="text-2xl font-semibold">{session.program.title}</h1>
        <p className="text-sm text-slate-500">Du {date(session.startDate)} au {date(session.endDate)} · {session.isRemote ? "À distance" : session.location ?? ""}</p>
      </div>

      {session.surveys.map((sv) => (
        <Link key={sv.id} href={`/extranet/evaluation/${sv.id}`} className="block rounded-lg border-2 border-amber-400 bg-white p-4 hover:bg-amber-50">
          <span className="font-semibold">{sv.title}</span> {sv.responses.length ? "(complété)" : "à compléter"}
        </Link>
      ))}
      {open.map((slot) => {
        const mine = slot.attendances.find((a) => a.trainerId === user.trainerId);
        return (
          <section key={slot.id} className="space-y-4 rounded-lg border-2 border-brand-500 bg-white p-5">
            <h2 className="font-semibold capitalize">Émargement : {day(slot.startsAt)}, {time(slot.startsAt)} – {time(slot.endsAt)}</h2>
            <table className="w-full text-sm">
              <tbody>
                {session.enrollments.map((e) => {
                  const a = slot.attendances.find((x) => x.learnerId === e.learnerId);
                  const signing = signer === `${slot.id}:${e.learnerId}`;
                  return (
                    <tr key={e.id} className="border-t border-slate-100 align-top">
                      <td className="py-2">{e.learner.firstName} {e.learner.lastName}</td>
                      <td className="py-2 text-right">
                        {a?.signature ? (
                          <span className="text-brand-700">Signé à {time(a.signedAt!)}</span>
                        ) : a && !a.present ? (
                          <form action={trainerMarkAbsent.bind(null, slot.id, e.learnerId, false)} className="inline">
                            <span className="text-red-600">Absent</span> <button className="text-xs text-slate-500 underline">annuler</button>
                          </form>
                        ) : signing ? (
                          <div className="ml-auto max-w-sm text-left"><SignaturePad action={learnerSignOnTrainerDevice.bind(null, slot.id, e.learnerId)} label={`Signature de ${e.learner.firstName}`} /></div>
                        ) : (
                          <span className="flex justify-end gap-3">
                            <Link href={`?signer=${slot.id}:${e.learnerId}`} className="text-xs text-brand-700 underline">Faire signer ici</Link>
                            <form action={trainerMarkAbsent.bind(null, slot.id, e.learnerId, true)}><button className="text-xs text-red-600 underline">Absent</button></form>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="mb-2 text-sm font-semibold">Votre signature de formateur</h3>
              {mine?.signature ? <p className="text-sm text-brand-700">Signé à {time(mine.signedAt!)}</p> : <SignaturePad action={trainerSign.bind(null, slot.id)} />}
            </div>
          </section>
        );
      })}

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 font-semibold">Planning</h2>
        <ul className="text-sm">
          {session.slots.map((s) => {
            const signed = s.attendances.filter((a) => a.learnerId && a.signature).length;
            return (
              <li key={s.id} className="flex justify-between border-t border-slate-100 py-1.5">
                <span className="capitalize">{day(s.startsAt)}, {time(s.startsAt)} – {time(s.endsAt)}</span>
                <span className="text-slate-500">{signed}/{session.enrollments.length} signatures</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
