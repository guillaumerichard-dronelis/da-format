import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { ProgramForm } from "../program-form";
import { deleteProgram, updateProgram } from "../actions";

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getCurrentOrganization();
  const program = await db.program.findFirst({ where: { id, organizationId: org.id } });
  if (!program) notFound();

  const plain = {
    ...program,
    durationHours: program.durationHours.toString(),
    durationDays: program.durationDays?.toString() ?? null,
    priceExclTax: program.priceExclTax?.toString() ?? null,
    vatRate: program.vatRate.toString(),
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/formations" className="text-sm text-slate-500 hover:underline">← Formations</Link>
        <h1 className="mt-1 text-2xl font-semibold">{program.title}</h1>
      </div>
      <ProgramForm action={updateProgram.bind(null, program.id)} program={plain} submitLabel="Enregistrer" />
      <form action={deleteProgram.bind(null, program.id)}>
        <button className="text-sm text-red-600 hover:underline">Supprimer cette formation</button>
      </form>
    </div>
  );
}
