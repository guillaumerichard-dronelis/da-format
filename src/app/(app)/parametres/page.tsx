import { getCurrentOrganization } from "@/lib/org";
import { OrgForm } from "./org-form";
import { CatalogForm } from "./catalog-form";

export default async function SettingsPage() {
  const org = await getCurrentOrganization();
  const { catalogSlug, catalogEnabled, catalogIntro, ...rest } = org;
  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Paramètres de l&apos;organisme</h1>
          <p className="mt-1 text-sm text-slate-500">Ces informations apparaissent sur les conventions, convocations, attestations et factures.</p>
        </div>
        <OrgForm values={{ ...rest, createdAt: null }} />
      </div>
      <section className="space-y-4 border-t border-slate-200 pt-8">
        <div>
          <h2 className="text-lg font-semibold">Catalogue en ligne</h2>
          <p className="mt-1 text-sm text-slate-500">Page publique listant vos formations et sessions à venir. Les demandes d&apos;inscription arrivent dans le CRM.</p>
        </div>
        <CatalogForm slug={catalogSlug} enabled={catalogEnabled} intro={catalogIntro} publicUrl={catalogSlug ? `/catalogue/${catalogSlug}` : null} />
      </section>
    </div>
  );
}
