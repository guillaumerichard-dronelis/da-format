import Link from "next/link";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { label, sessionTypes } from "@/lib/session-labels";
import { StatusBadge } from "./status-badge";

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const { periode } = await searchParams;
  const org = await getCurrentOrganization();
  const now = new Date();
  const sessions = await db.session.findMany({
    where: {
      organizationId: org.id,
      ...(periode === "passees" ? { endDate: { lt: now } } : periode === "toutes" ? {} : { OR: [{ endDate: { gte: now } }, { endDate: null }] }),
    },
    include: {
      program: { select: { title: true } },
      company: { select: { name: true } },
      _count: { select: { enrollments: { where: { status: { in: ["PRE_REGISTERED", "CONFIRMED"] } } } } },
    },
    orderBy: [{ startDate: { sort: periode === "passees" ? "desc" : "asc", nulls: "last" } }],
  });
  const tabs = [
    { key: undefined, label: "À venir et en cours" },
    { key: "passees", label: "Passées" },
    { key: "toutes", label: "Toutes" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Sessions</h1>
        <Link href="/sessions/nouvelle" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Nouvelle session</Link>
      </div>
      <div className="flex gap-2">
        {tabs.map((t) => (
          <Link key={t.label} href={t.key ? `/sessions?periode=${t.key}` : "/sessions"}
            className={`rounded-full px-3 py-1 text-sm ${periode === t.key ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Formation</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Dates</th>
              <th className="px-4 py-3 font-medium">Lieu</th>
              <th className="px-4 py-3 font-medium">Inscrits</th>
              <th className="px-4 py-3 font-medium">Statut</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/sessions/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.program.title}</Link>
                  {s.company && <div className="text-xs text-slate-500">{s.company.name}</div>}
                </td>
                <td className="px-4 py-3">{label(sessionTypes, s.type)}</td>
                <td className="px-4 py-3">{s.startDate ? `${formatDate(s.startDate)} → ${formatDate(s.endDate)}` : "À planifier"}</td>
                <td className="px-4 py-3">{s.isRemote ? "À distance" : (s.location ?? "—")}</td>
                <td className="px-4 py-3">{s._count.enrollments}{s.maxLearners ? ` / ${s.maxLearners}` : ""}</td>
                <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Aucune session.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
