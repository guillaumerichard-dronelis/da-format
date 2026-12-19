// Import des sessions exportées de Digiforma (fichier produit par l'export du projet).
// Usage : node prisma/import-digiforma.mjs chemin/vers/digiforma-import.json [--dry-run]
//
// Le script est rejouable : une session déjà importée (même référence) est ignorée,
// et les programmes, lieux, intervenants, entreprises, financeurs et apprenants existants
// sont réutilisés (rapprochement par titre, nom ou e-mail).
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const file = process.argv[2];
const dryRun = process.argv.includes("--dry-run");
if (!file) {
  console.error("Usage : node prisma/import-digiforma.mjs fichier.json [--dry-run]");
  process.exit(1);
}

const data = JSON.parse(readFileSync(file, "utf8"));
const db = new PrismaClient();
const norm = (s) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase().replace(/\s+/g, " ");
// Heures de Digiforma : heure de Paris, sans fuseau.
const parisDate = (local) => {
  const guess = new Date(local + "Z");
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const p = Object.fromEntries(fmt.formatToParts(guess).map((x) => [x.type, x.value]));
  const asParis = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute);
  return new Date(guess.getTime() - (asParis - guess.getTime()));
};
const day = (d) => (d ? new Date(d + "T00:00:00Z") : null);

const stats = { sessionsCreated: 0, sessionsSkipped: 0, programs: 0, rooms: 0, trainers: 0, companies: 0, funders: 0, learners: 0, enrollments: 0, slots: 0 };

async function main() {
  const org = await db.organization.findFirst();
  if (!org) throw new Error("Aucun organisme : lancez d'abord prisma/bootstrap.mjs");
  const orgId = org.id;

  // Index des données existantes, pour réutiliser plutôt que dupliquer.
  const ids = { programs: {}, rooms: {}, trainers: {}, companies: {}, funders: {}, learners: {} };
  const existing = {
    programs: new Map((await db.program.findMany({ where: { organizationId: orgId } })).map((x) => [norm(x.title), x.id])),
    rooms: new Map((await db.room.findMany({ where: { organizationId: orgId } })).map((x) => [norm(x.name), x.id])),
    trainers: new Map((await db.trainer.findMany({ where: { organizationId: orgId } })).map((x) => [norm(x.lastName + " " + x.firstName), x.id])),
    companies: new Map((await db.company.findMany({ where: { organizationId: orgId } })).map((x) => [norm(x.name), x.id])),
    funders: new Map((await db.funder.findMany({ where: { organizationId: orgId } })).map((x) => [norm(x.name), x.id])),
    learners: new Map(),
  };
  for (const l of await db.learner.findMany({ where: { organizationId: orgId } })) {
    if (l.email) existing.learners.set(l.email.toLowerCase(), l.id);
    existing.learners.set("nom:" + norm(l.lastName + " " + l.firstName), l.id);
  }
  let fake = 0;
  const create = async (model, data) => (dryRun ? { id: `dry-${++fake}` } : db[model].create({ data }));

  for (const [key, p] of Object.entries(data.programs)) {
    const hit = existing.programs.get(norm(p.title));
    if (hit) { ids.programs[key] = hit; continue; }
    const { isRemote: _isRemote, ...fields } = p;
    ids.programs[key] = (await create("program", { organizationId: orgId, ...fields, durationHours: p.durationHours || 0 })).id;
    stats.programs++;
  }
  for (const [key, r] of Object.entries(data.rooms)) {
    const hit = existing.rooms.get(norm(r.name));
    if (hit) { ids.rooms[key] = hit; continue; }
    ids.rooms[key] = (await create("room", { organizationId: orgId, name: r.name, address: r.address })).id;
    stats.rooms++;
  }
  for (const [key, t] of Object.entries(data.trainers)) {
    const hit = existing.trainers.get(norm(t.lastName + " " + t.firstName));
    if (hit) { ids.trainers[key] = hit; continue; }
    ids.trainers[key] = (await create("trainer", { organizationId: orgId, ...t })).id;
    stats.trainers++;
  }
  for (const [key, c] of Object.entries(data.companies)) {
    const hit = existing.companies.get(norm(c.name));
    if (hit) { ids.companies[key] = hit; continue; }
    const id = (await create("company", { organizationId: orgId, name: c.name })).id;
    ids.companies[key] = id;
    existing.companies.set(norm(c.name), id);
    stats.companies++;
  }
  for (const [key, f] of Object.entries(data.funders)) {
    const hit = existing.funders.get(norm(f.name));
    if (hit) { ids.funders[key] = hit; continue; }
    ids.funders[key] = (await create("funder", { organizationId: orgId, name: f.name, type: f.type })).id;
    stats.funders++;
  }
  for (const [key, l] of Object.entries(data.learners)) {
    const hit = (l.email && existing.learners.get(l.email.toLowerCase())) || existing.learners.get("nom:" + norm(l.lastName + " " + l.firstName));
    if (hit) { ids.learners[key] = hit; continue; }
    ids.learners[key] = (await create("learner", {
      organizationId: orgId, firstName: l.firstName || "-", lastName: l.lastName, email: l.email,
      companyId: l.companyKey ? ids.companies[l.companyKey] : null,
    })).id;
    stats.learners++;
  }

  const known = new Set((await db.session.findMany({ where: { organizationId: orgId, reference: { not: null } }, select: { reference: true } })).map((s) => s.reference));
  for (const s of data.sessions) {
    if (known.has(s.reference)) { stats.sessionsSkipped++; continue; }
    const roomId = s.roomKey ? ids.rooms[s.roomKey] : null;
    const payload = {
      organizationId: orgId,
      programId: ids.programs[s.programKey],
      companyId: s.companyKey ? ids.companies[s.companyKey] : null,
      reference: s.reference,
      type: s.type,
      status: s.status,
      location: s.location,
      isRemote: s.isRemote,
      priceExclTax: s.priceExclTax,
      startDate: day(s.startDate),
      endDate: day(s.endDate),
      slots: { create: s.slots.map((x) => ({ startsAt: parisDate(x.startsAt), endsAt: parisDate(x.endsAt), roomId, isRemote: s.isRemote })) },
      trainers: { create: s.trainerKeys.map((k) => ({ trainerId: ids.trainers[k] })) },
      enrollments: {
        create: s.enrollments.map((e) => ({
          learnerId: ids.learners[e.learnerKey],
          companyId: e.companyKey ? ids.companies[e.companyKey] : null,
          funderId: e.funderKey ? ids.funders[e.funderKey] : null,
          status: "CONFIRMED",
          priceExclTax: e.priceExclTax,
        })),
      },
    };
    if (!dryRun) await db.session.create({ data: payload });
    known.add(s.reference);
    stats.sessionsCreated++;
    stats.slots += s.slots.length;
    stats.enrollments += s.enrollments.length;
  }
}

try {
  await main();
  console.log((dryRun ? "[simulation] " : "") + "Import Digiforma terminé :");
  console.table(stats);
} catch (e) {
  console.error(`Échec : ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
