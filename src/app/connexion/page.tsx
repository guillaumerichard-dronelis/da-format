import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "TRAINER" || user.role === "LEARNER" ? "/extranet" : "/");
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <div className="text-2xl font-bold text-brand-700">DA-Format</div>
          <p className="text-sm text-slate-500">Connectez-vous à votre espace.</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
