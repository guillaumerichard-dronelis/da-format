import "server-only";
import { db } from "@/lib/db";

export async function payerGroups(organizationId: string, withFunders = true) {
  const where = { organizationId };
  const [companies, learners, funders] = await Promise.all([
    db.company.findMany({ where, orderBy: { name: "asc" } }),
    db.learner.findMany({ where: { ...where, companyId: null }, orderBy: { lastName: "asc" } }),
    withFunders ? db.funder.findMany({ where, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);
  return [
    { label: "Entreprises", options: companies.map((c) => ({ value: `company:${c.id}`, label: c.name })) },
    { label: "Particuliers", options: learners.map((l) => ({ value: `learner:${l.id}`, label: `${l.lastName} ${l.firstName}` })) },
    ...(withFunders ? [{ label: "Financeurs", options: funders.map((f) => ({ value: `funder:${f.id}`, label: f.name })) }] : []),
  ];
}
