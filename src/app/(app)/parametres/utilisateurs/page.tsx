import { db } from "@/lib/db";
import { requireUser, roleLabels } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { UserForm } from "./user-form";
import { toggleUser } from "./actions";

export default async function UsersPage() {
  const admin = await requireUser(["ADMIN"]);
  const users = await db.user.findMany({ where: { organizationId: admin.organizationId }, orderBy: [{ role: "asc" }, { name: "asc" }] });
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Utilisateurs</h1>
      <div className="rounded-lg border border-slate-200 bg-white p-4"><UserForm /></div>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr><th className="px-4 py-3 font-medium">Nom</th><th className="px-4 py-3 font-medium">Email</th><th className="px-4 py-3 font-medium">Rôle</th><th className="px-4 py-3 font-medium">Dernière connexion</th><th /></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={`border-t border-slate-100 ${u.isActive ? "" : "text-slate-400"}`}>
                <td className="px-4 py-3">{u.name}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{roleLabels[u.role]}</td>
                <td className="px-4 py-3">{formatDate(u.lastLoginAt)}</td>
                <td className="px-4 py-3 text-right">
                  {u.id !== admin.id && (
                    <form action={toggleUser.bind(null, u.id)}>
                      <button className="text-xs text-brand-700 hover:underline">{u.isActive ? "Désactiver" : "Réactiver"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Les accès des stagiaires et des formateurs à leur extranet se gèrent depuis leur fiche.</p>
    </div>
  );
}
