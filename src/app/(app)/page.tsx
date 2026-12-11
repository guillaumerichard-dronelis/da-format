import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";

export default async function DashboardPage() {
  const org = await getCurrentOrganization();
  const where = { organizationId: org.id };
  const [programs, sessions, learners, companies] = await Promise.all([
    db.program.count({ where }),
    db.session.count({ where }),
    db.learner.count({ where }),
    db.company.count({ where }),
  ]);
  const tiles = [
    { label: "Formations au catalogue", value: programs, href: "/formations" },
    { label: "Sessions", value: sessions, href: "/sessions" },
    { label: "Stagiaires", value: learners, href: "/stagiaires" },
    { label: "Entreprises clientes", value: companies, href: "/entreprises" },
  ];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Tableau de bord</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => {
          const body = (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="text-sm text-slate-500">{t.label}</div>
              <div className="mt-1 text-3xl font-semibold">{t.value}</div>
            </div>
          );
          return t.href ? <Link key={t.label} href={t.href}>{body}</Link> : <div key={t.label}>{body}</div>;
        })}
      </div>
    </div>
  );
}
