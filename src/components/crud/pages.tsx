import Link from "next/link";
import { notFound } from "next/navigation";
import { entities, funderTypes, type EntityKind } from "@/lib/entities";
import { includes, repo } from "@/lib/entity-repo";
import { db } from "@/lib/db";
import { getCurrentOrganization } from "@/lib/org";
import { EntityForm } from "./entity-form";
import { deleteEntity, saveEntity } from "./actions";
import { AccessForm } from "./access-form";
import { grantExtranetAccess, revokeExtranetAccess } from "./access";
import { formatDate } from "@/lib/format";

function cell(row: Record<string, unknown>, key: string): string {
  const value = key.split(".").reduce<unknown>((acc, k) => (acc as Record<string, unknown> | null)?.[k], row);
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (key === "type") return funderTypes.find((t) => t.value === value)?.label ?? String(value);
  return String(value);
}

async function relationOptions(organizationId: string) {
  const companies = await db.company.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return { company: companies.map((c) => ({ value: c.id, label: c.name })) };
}

function plain(row: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, v !== null && typeof v === "object" && "toFixed" in (v as object) ? String(v) : v]),
  );
}

export async function EntityListPage({ kind, q }: { kind: EntityKind; q?: string }) {
  const cfg = entities[kind];
  const org = await getCurrentOrganization();
  const rows: Record<string, unknown>[] = await repo(kind).findMany({
    where: {
      organizationId: org.id,
      ...(q ? { OR: cfg.searchFields.map((f) => ({ [f]: { contains: q, mode: "insensitive" } })) } : {}),
    },
    include: includes[kind],
    orderBy: cfg.orderBy,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{cfg.title}</h1>
        <Link href={`${cfg.path}/nouveau`} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
          {cfg.newLabel}
        </Link>
      </div>
      <form className="max-w-sm">
        <input name="q" defaultValue={q} placeholder="Rechercher" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
      </form>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>{cfg.columns.map((c) => <th key={c.key} className="px-4 py-3 font-medium">{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className="border-t border-slate-100 hover:bg-slate-50">
                {cfg.columns.map((c, i) => (
                  <td key={c.key} className="px-4 py-3">
                    {i === 0 ? (
                      <Link href={`${cfg.path}/${r.id}`} className="font-medium text-brand-700 hover:underline">{cell(r, c.key)}</Link>
                    ) : (
                      cell(r, c.key)
                    )}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={cfg.columns.length} className="px-4 py-10 text-center text-slate-500">Aucun {cfg.singular} pour le moment.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export async function EntityNewPage({ kind }: { kind: EntityKind }) {
  const cfg = entities[kind];
  const org = await getCurrentOrganization();
  return (
    <div className="space-y-6">
      <div>
        <Link href={cfg.path} className="text-sm text-slate-500 hover:underline">← {cfg.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{cfg.newLabel}</h1>
      </div>
      <EntityForm kind={kind} action={saveEntity.bind(null, kind, null)} relations={await relationOptions(org.id)} submitLabel="Créer" />
    </div>
  );
}

export async function EntityEditPage({ kind, id }: { kind: EntityKind; id: string }) {
  const cfg = entities[kind];
  const org = await getCurrentOrganization();
  const row = await repo(kind).findFirst({ where: { id, organizationId: org.id } });
  if (!row) notFound();
  return (
    <div className="space-y-6">
      <div>
        <Link href={cfg.path} className="text-sm text-slate-500 hover:underline">← {cfg.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{cfg.displayName(row)}</h1>
      </div>
      <EntityForm
        kind={kind}
        action={saveEntity.bind(null, kind, id)}
        values={plain(row)}
        relations={await relationOptions(org.id)}
        submitLabel="Enregistrer"
      />
      {(kind === "learner" || kind === "trainer" || kind === "company") && <ExtranetAccess kind={kind} id={id} />}
      <form action={deleteEntity.bind(null, kind, id)}>
        <button className="text-sm text-red-600 hover:underline">Supprimer</button>
      </form>
    </div>
  );
}

async function ExtranetAccess({ kind, id }: { kind: "learner" | "trainer" | "company"; id: string }) {
  const user = await db.user.findFirst({ where: kind === "learner" ? { learnerId: id } : kind === "trainer" ? { trainerId: id } : { companyId: id, role: "CLIENT" } });
  const active = Boolean(user?.isActive);
  return (
    <section className="max-w-3xl space-y-3 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Accès extranet</h2>
      <p className="text-sm text-slate-500">
        {active
          ? `Accès actif (identifiant ${user!.email}, dernière connexion : ${formatDate(user!.lastLoginAt)}).`
          : kind === "learner"
            ? "Le stagiaire pourra consulter ses convocations et documents, et signer les feuilles d'émargement."
            : kind === "trainer"
              ? "Le formateur pourra consulter son planning et faire émarger les stagiaires."
              : "L'entreprise pourra suivre les inscriptions et la présence de ses salariés, télécharger conventions, attestations et factures, et accepter ses devis en ligne. L'identifiant est l'email de la fiche."}
      </p>
      <AccessForm action={grantExtranetAccess.bind(null, kind, id)} hasAccess={active} />
      {active && (
        <form action={revokeExtranetAccess.bind(null, kind, id)}>
          <button className="text-sm text-red-600 hover:underline">Désactiver l&apos;accès</button>
        </form>
      )}
    </section>
  );
}
