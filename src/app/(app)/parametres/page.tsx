import { getCurrentOrganization } from "@/lib/org";
import { OrgForm } from "./org-form";

export default async function SettingsPage() {
  const org = await getCurrentOrganization();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Paramètres de l&apos;organisme</h1>
        <p className="mt-1 text-sm text-slate-500">Ces informations apparaissent sur les conventions, convocations, attestations et factures.</p>
      </div>
      <OrgForm values={{ ...org, createdAt: null }} />
    </div>
  );
}
