import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { OpportunityForm } from "../forms";
import { createOpportunity } from "../actions";

export default async function NewOpportunityPage() {
  const org = await getCurrentOrganization();
  const [programs, companies] = await Promise.all([
    db.program.findMany({ where: { organizationId: org.id }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
    db.company.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/crm" className="text-sm text-slate-500 hover:underline">← CRM</Link>
        <h1 className="mt-1 text-2xl font-semibold">Nouvelle opportunité</h1>
      </div>
      <OpportunityForm
        action={createOpportunity}
        programs={programs.map((p) => ({ value: p.id, label: p.title }))}
        companies={companies.map((c) => ({ value: c.id, label: c.name }))}
        submitLabel="Créer l'opportunité"
      />
    </div>
  );
}
