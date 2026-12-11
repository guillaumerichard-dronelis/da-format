import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogOrg } from "@/lib/catalog";

export default async function CatalogLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = await getCatalogOrg(slug);
  if (!org) notFound();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href={`/catalogue/${org.catalogSlug}`} className="text-lg font-semibold text-brand-700">{org.name}</Link>
          <span className="text-sm text-slate-500">Catalogue des formations</span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
      <footer className="mx-auto max-w-5xl px-6 pb-8 text-xs text-slate-500">
        {org.name}
        {org.city && ` · ${org.city}`}
        {org.nda && ` · Déclaration d'activité n° ${org.nda} (cet enregistrement ne vaut pas agrément de l'État)`}
        {org.email && ` · ${org.email}`}
        {org.phone && ` · ${org.phone}`}
      </footer>
    </div>
  );
}
