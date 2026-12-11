import { EXTRANET_ROLES, requireUser, roleLabels } from "@/lib/auth";
import { logout } from "@/app/auth/actions";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ExtranetLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(EXTRANET_ROLES);
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link href="/extranet">
            <div className="font-bold text-brand-700">{user.organization.name}</div>
            <div className="text-xs text-slate-500">Espace {roleLabels[user.role].toLowerCase()}</div>
          </Link>
          <div className="text-right text-sm">
            <div>{user.name}</div>
            <form action={logout}><button className="text-xs text-slate-500 hover:underline">Se déconnecter</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">{children}</main>
    </div>
  );
}
