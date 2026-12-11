"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/auth/actions";

const sections: { href: string; label: string; soon?: boolean }[] = [
  { href: "/", label: "Tableau de bord" },
  { href: "/formations", label: "Formations" },
  { href: "/sessions", label: "Sessions" },
  { href: "/elearning", label: "E-learning" },
  { href: "/stagiaires", label: "Stagiaires" },
  { href: "/entreprises", label: "Entreprises" },
  { href: "/formateurs", label: "Formateurs" },
  { href: "/financeurs", label: "Financeurs" },
  { href: "/crm", label: "CRM" },
  { href: "/facturation", label: "Facturation" },
  { href: "/qualite", label: "Qualité" },
  { href: "/bpf", label: "BPF" },
  { href: "/parametres", label: "Paramètres" },
];

export function Sidebar({ orgName, userName, isAdmin }: { orgName: string; userName: string; isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="px-5 py-5">
        <div className="text-lg font-bold text-brand-700">DA-Format</div>
        <div className="truncate text-xs text-slate-500">{orgName}</div>
      </div>
      <nav className="flex flex-col gap-0.5 px-3">
        {sections.map((s) => {
          const active = s.href === "/" ? pathname === "/" : s.href === "/parametres" ? pathname === "/parametres" : pathname.startsWith(s.href);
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
        {isAdmin && (
          <Link href="/parametres/utilisateurs" className={`rounded-md px-3 py-2 text-sm ${pathname.startsWith("/parametres/utilisateurs") ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}>
            Utilisateurs
          </Link>
        )}
        {isAdmin && (
          <Link href="/parametres/api" className={`rounded-md px-3 py-2 text-sm ${pathname.startsWith("/parametres/api") ? "bg-brand-50 font-semibold text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}>
            API et webhooks
          </Link>
        )}
      </nav>
      <div className="mt-auto border-t border-slate-200 px-5 py-4 text-sm">
        <Link href="/compte" className="block truncate font-medium text-slate-700 hover:underline">{userName}</Link>
        <form action={logout}>
          <button className="text-xs text-slate-500 hover:underline">Se déconnecter</button>
        </form>
      </div>
    </aside>
  );
}
