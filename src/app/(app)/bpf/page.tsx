import Link from "next/link";
import { getCurrentOrganization } from "@/lib/org";
import { computeBpf } from "@/lib/bpf";

const eur = (n: number | undefined) => `${Math.round(n ?? 0).toLocaleString("fr-FR")} €`;
const hrs = (n: number) => Math.round(n).toLocaleString("fr-FR");

const C_LINES: [string, string][] = [
  ["1", "Entreprises pour la formation de leurs salariés"],
  ["2a", "Organismes gestionnaires : contrats d'apprentissage"],
  ["2b", "Organismes gestionnaires : contrats de professionnalisation"],
  ["2c", "Organismes gestionnaires : promotion ou reconversion par alternance"],
  ["2d", "Organismes gestionnaires : projets de transition professionnelle"],
  ["2e", "Organismes gestionnaires : compte personnel de formation"],
  ["2f", "Organismes gestionnaires : dispositifs pour les personnes en recherche d'emploi"],
  ["2g", "Organismes gestionnaires : dispositifs pour les travailleurs non-salariés"],
  ["2h", "Organismes gestionnaires : plan de développement des compétences ou autres dispositifs"],
  ["3", "Pouvoirs publics pour la formation de leurs agents"],
  ["4", "Instances européennes"],
  ["5", "État"],
  ["6", "Conseils régionaux"],
  ["7", "France Travail"],
  ["8", "Autres ressources publiques"],
  ["9", "Contrats avec des personnes à titre individuel et à leurs frais"],
  ["10", "Contrats avec d'autres organismes de formation"],
  ["11", "Autres produits au titre de la formation professionnelle"],
];

export default async function BpfPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  const { annee } = await searchParams;
  const org = await getCurrentOrganization();
  const current = new Date().getFullYear();
  const year = Number(annee) || current - 1;
  const b = await computeBpf(org.id, year);
  const th = "px-3 py-2 text-left font-medium text-slate-500";
  const td = "px-3 py-2 border-t border-slate-100";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bilan pédagogique et financier {year}</h1>
          <p className="text-sm text-slate-500">
            Pré-remplissage à partir de {b.invoicesCount} facture{b.invoicesCount > 1 ? "s" : ""} et {b.sessionsCount} session{b.sessionsCount > 1 ? "s" : ""}. À vérifier avant la télédéclaration sur Mon Activité Formation.
          </p>
        </div>
        <div className="flex gap-2 text-sm">
          {[current - 2, current - 1, current].map((y) => (
            <Link key={y} href={`/bpf?annee=${y}`} className={`rounded-full px-3 py-1 ${y === year ? "bg-brand-600 text-white" : "bg-white ring-1 ring-slate-200"}`}>{y}</Link>
          ))}
        </div>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-lg font-semibold">Cadre C : origine des produits (HT)</h2>
        <table className="w-full text-sm">
          <tbody>
            {C_LINES.map(([k, label]) => (
              <tr key={k} className={b.C.lines[k] ? "" : "text-slate-400"}>
                <td className={`${td} w-12`}>{k}</td>
                <td className={td}>{label}</td>
                <td className={`${td} text-right`}>{eur(b.C.lines[k])}</td>
              </tr>
            ))}
            <tr className="font-semibold"><td className={td} /><td className={td}>Total des produits</td><td className={`${td} text-right`}>{eur(b.C.total)}</td></tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">
          Classement automatique : factures aux entreprises en ligne 1, OPCO en 2h, CPF en 2e, France Travail en 7, Régions en 6, particuliers en 9.
          Les contrats d&apos;apprentissage, de professionnalisation, Pro-A et transitions professionnelles (2a à 2d) sont à reclasser à la main.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-lg font-semibold">Cadre E : personnes dispensant des heures de formation</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={th} /><th className={th}>Nombre de formateurs</th><th className={th}>Heures dispensées</th></tr></thead>
          <tbody>
            <tr><td className={td}>Formateurs de l&apos;organisme</td><td className={td}>{b.E.internal.trainers}</td><td className={td}>{hrs(b.E.internal.hours)}</td></tr>
            <tr><td className={td}>Formateurs extérieurs (sous-traitants)</td><td className={td}>{b.E.external.trainers}</td><td className={td}>{hrs(b.E.external.hours)}</td></tr>
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-lg font-semibold">Cadre F-1 : type de stagiaires</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={th} /><th className={th}>Stagiaires</th><th className={th}>Heures de formation suivies</th></tr></thead>
          <tbody>
            {([["a", "Salariés d'employeurs privés"], ["c", "Personnes en recherche d'emploi"], ["d", "Particuliers à leurs propres frais"], ["e", "Autres stagiaires"]] as const).map(([k, l]) => (
              <tr key={k}><td className={td}>{k}. {l}</td><td className={td}>{b.F1[k].n}</td><td className={td}>{hrs(b.F1[k].h)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">Rattachement : stagiaire avec entreprise = salarié ; particulier financé par France Travail = demandeur d&apos;emploi ; sinon particulier. Heures = émargement réel, ou heures planifiées sans émargement.</p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-lg font-semibold">Cadre F-3 : objectif général des prestations</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={th} /><th className={th}>Stagiaires</th><th className={th}>Heures</th></tr></thead>
          <tbody>
            <tr><td className={td}>Formations visant une certification (RNCP ou RS)</td><td className={td}>{b.F3.a.n}</td><td className={td}>{hrs(b.F3.a.h)}</td></tr>
            <tr><td className={td}>Autres formations professionnelles</td><td className={td}>{b.F3.d.n}</td><td className={td}>{hrs(b.F3.d.h)}</td></tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">Cochez « formation certifiante » dans la fiche formation pour la classer en certification. Le niveau RNCP exact est à préciser lors de la déclaration.</p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="mb-2 text-lg font-semibold">Cadre F-4 : principales spécialités de formation</h2>
        <table className="w-full text-sm">
          <thead><tr><th className={th}>Code NSF</th><th className={th}>Stagiaires</th><th className={th}>Heures</th></tr></thead>
          <tbody>
            {b.F4.map(([code, v]) => <tr key={code}><td className={td}>{code}</td><td className={td}>{v.n}</td><td className={td}>{hrs(v.h)}</td></tr>)}
            {b.F4.length === 0 && <tr><td colSpan={3} className={`${td} text-slate-500`}>Aucune session sur l&apos;exercice.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
}
