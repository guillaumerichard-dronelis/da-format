import { requireUser, roleLabels } from "@/lib/auth";
import { PasswordForm } from "./password-form";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mon compte</h1>
        <p className="text-sm text-slate-500">{user.name} · {user.email} · {roleLabels[user.role]}</p>
      </div>
      <PasswordForm />
    </div>
  );
}
