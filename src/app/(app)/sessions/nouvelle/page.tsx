import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { SessionForm } from "../forms";
import { createSession } from "../actions";

export default async function NewSessionPage({ searchParams }: { searchParams: Promise<{ formation?: string }> }) {
  const { formation } = await searchParams;
  const org = await getCurrentOrganization();
  const [programs, companies] = await Promise.all([
    db.program.findMany({ where: { organizationId: org.id }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.company.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/sessions" className="text-sm text-slate-500 hover:underline">← Sessions</Link>
        <h1 className="mt-1 text-2xl font-semibold">Nouvelle session</h1>
      </div>
      <SessionForm
        action={createSession}
        programs={programs.map((p) => ({ value: p.id, label: p.title }))}
        companies={companies.map((c) => ({ value: c.id, label: c.name }))}
        values={{ programId: formation ?? null }}
        submitLabel="Créer la session"
      />
    </div>
  );
}
