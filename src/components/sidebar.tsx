"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const sections = [
  { href: "/", label: "Tableau de bord" },
  { href: "/formations", label: "Formations" },
  { href: "/sessions", label: "Sessions", soon: true },
  { href: "/stagiaires", label: "Stagiaires", soon: true },
  { href: "/entreprises", label: "Entreprises", soon: true },
  { href: "/formateurs", label: "Formateurs", soon: true },
  { href: "/financeurs", label: "Financeurs", soon: true },
  { href: "/facturation", label: "Facturation", soon: true },
  { href: "/qualite", label: "Qualité", soon: true },
];

export function Sidebar({ orgName }: { orgName: string }) {
  const pathname = usePathname();
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="px-5 py-5">
        <div className="text-lg font-bold text-brand-700">DA-Format</div>
        <div className="truncate text-xs text-slate-500">{orgName}</div>
      </div>
      <nav className="flex flex-col gap-0.5 px-3">
        {sections.map((s) => {
          const active = s.href === "/" ? pathname === "/" : pathname.startsWith(s.href);
          if (s.soon)
            return (
              <span key={s.href} className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-slate-400">
                {s.label}
                <span className="rounded bg-slate-100 px-1.5 text-[10px] uppercase">bientôt</span>
              </span>
            );
          return (
            <Link
              key={s.href}
              href={s.href}
              className={`rounded-md px-3 py-2 text-sm ${active ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}
            >
              {s.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
