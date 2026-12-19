// Import des opportunités du CRM Digiforma (fichier produit par scripts/digiforma/normalize_crm.py).
// Usage : node prisma/import-digiforma-crm.mjs chemin/vers/digiforma-crm-import.json [--dry-run]
//
// Rejouable : une opportunité déjà importée (source « Digiforma #id ») est ignorée.
// Les entreprises et programmes existants sont réutilisés (rapprochement par nom / titre).
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const file = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!file) {
  console.error("Usage : node prisma/import-digiforma-crm.mjs fichier.json [--dry-run]");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8"));
const db = new PrismaClient();
const norm = (s) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase().replace(/\s+/g, " ");
const day = (d) => (d ? new Date(d + "T12:00:00Z") : undefined);
const stats = { created: 0, skipped: 0, companiesCreated: 0, notes: 0 };

async function main() {
  const org = await db.organization.findFirst();
  if (!org) throw new Error("Aucun organisme : lancez d'abord prisma/bootstrap.mjs");
  const orgId = org.id;
  const companies = new Map((await db.company.findMany({ where: { organizationId: orgId } })).map((c) => [norm(c.name), c.id]));
  const programs = new Map((await db.program.findMany({ where: { organizationId: orgId } })).map((p) => [norm(p.title), p.id]));
  const known = new Set(
    (await db.opportunity.findMany({ where: { organizationId: orgId, source: { startsWith: "Digiforma #" } }, select: { source: true } })).map((o) => o.source),
  );

  for (const o of data.opportunities) {
    if (known.has(o.source)) { stats.skipped++; continue; }
    let companyId = null;
    if (o.companyName) {
      companyId = companies.get(norm(o.companyName)) ?? null;
      if (!companyId) {
        companyId = dryRun ? `dry-${stats.companiesCreated}` : (await db.company.create({ data: { organizationId: orgId, name: o.companyName, contactName: o.contactName, email: o.email, phone: o.phone } })).id;
        companies.set(norm(o.companyName), companyId);
        stats.companiesCreated++;
      }
    }
    const payload = {
      organizationId: orgId,
      title: o.title || "Opportunité Digiforma",
      stage: o.stage,
      source: o.source,
      companyId,
      programId: o.programTitle ? programs.get(norm(o.programTitle)) ?? null : null,
      contactName: o.contactName,
      email: o.email,
      phone: o.phone,
      learnersCount: o.learnersCount,
      amount: o.amount,
      expectedAt: day(o.expectedAt) ?? null,
      message: o.message,
      lostReason: o.lostReason,
      createdAt: day(o.createdAt),
      notes: { create: o.notes.map((n) => ({ body: n.body, authorName: n.authorName, createdAt: day(n.createdAt) })) },
    };
    if (!dryRun) await db.opportunity.create({ data: payload });
    known.add(o.source);
    stats.created++;
    stats.notes += o.notes.length;
  }
}

try {
  await main();
  console.log((dryRun ? "[simulation] " : "") + "Import du CRM Digiforma terminé :");
  console.table(stats);
} catch (e) {
  console.error(`Échec : ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
