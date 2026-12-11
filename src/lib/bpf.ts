import "server-only";
import { db } from "./db";
import { totals } from "./billing";
import { loadSessionForDocuments, slotHours } from "./pdf/data";

/**
 * Pré-remplissage du Bilan pédagogique et financier (cerfa 10443) pour un exercice.
 * Les montants viennent des factures émises (avoirs déduits), les effectifs et heures
 * des sessions qui ont eu lieu pendant l'exercice. À vérifier avant télédéclaration.
 */
export async function computeBpf(organizationId: string, year: number) {
  const from = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year + 1, 0, 1));
  const org = await db.organization.findUniqueOrThrow({ where: { id: organizationId } });

  // ----- Cadre C : origine des produits -----
  const invoices = await db.invoice.findMany({
    where: { organizationId, issuedAt: { gte: from, lt: to }, status: { not: "DRAFT" } },
    include: { lines: true, funder: true },
  });
  const C: Record<string, number> = {};
  const add = (k: string, v: number) => (C[k] = (C[k] ?? 0) + v);
  for (const inv of invoices) {
    const ht = totals(inv.lines, true).ht; // le BPF se remplit en HT
    if (inv.funder) {
      const t = inv.funder.type;
      add(t === "OPCO" ? "2h" : t === "CPF" ? "2e" : t === "FRANCE_TRAVAIL" ? "7" : t === "REGION" ? "6" : t === "COMPANY" ? "1" : "11", ht);
    } else if (inv.companyId) add("1", ht);
    else if (inv.learnerId) add("9", ht);
    else add("11", ht);
  }
  const line2 = ["2a", "2b", "2c", "2d", "2e", "2f", "2g", "2h"].reduce((s, k) => s + (C[k] ?? 0), 0);
  const totalC = ["1", "3", "4", "5", "6", "7", "8", "9", "10", "11"].reduce((s, k) => s + (C[k] ?? 0), 0) + line2;

  // ----- Sessions de l'exercice (au moins un créneau dans l'année) -----
  const sessionIds = (
    await db.session.findMany({
      where: { organizationId, status: { not: "CANCELLED" }, slots: { some: { startsAt: { gte: from, lt: to } } } },
      select: { id: true },
    })
  ).map((s) => s.id);
  const sessions = (await Promise.all(sessionIds.map((id) => loadSessionForDocuments(id, organizationId)))).filter((s) => s !== null);

  // ----- Cadre E : formateurs -----
  const E = { internal: { trainers: new Set<string>(), hours: 0 }, external: { trainers: new Set<string>(), hours: 0 } };
  // ----- Cadre F : stagiaires -----
  const F1 = { a: { n: 0, h: 0 }, c: { n: 0, h: 0 }, d: { n: 0, h: 0 }, e: { n: 0, h: 0 } };
  const F3 = { a: { n: 0, h: 0 }, d: { n: 0, h: 0 } };
  const F4 = new Map<string, { n: number; h: number }>();

  for (const s of sessions) {
    const yearSlots = s.slots.filter((sl) => sl.startsAt >= from && sl.startsAt < to);
    const hoursInYear = yearSlots.reduce((h, sl) => h + slotHours(sl), 0);
    for (const t of s.trainers) {
      const bucket = t.trainer.isSubcontractor ? E.external : E.internal;
      bucket.trainers.add(t.trainerId);
      bucket.hours += hoursInYear;
    }
    // Heures suivies dans l'exercice : créneaux émargés présents, ou heures planifiées si aucun émargement n'a été saisi.
    const hasAttendance = s.slots.some((sl) => sl.attendances.length > 0);
    for (const e of s.enrollments) {
      const h = yearSlots.reduce(
        (sum, sl) => sum + (!hasAttendance || sl.attendances.some((a) => a.learnerId === e.learnerId && a.present) ? slotHours(sl) : 0),
        0,
      );
      const k = e.companyId ? "a" : e.funder?.type === "FRANCE_TRAVAIL" ? "c" : "d";
      F1[k].n += 1;
      F1[k].h += h;
      const obj = s.program.certifying ? "a" : "d";
      F3[obj].n += 1;
      F3[obj].h += h;
      const nsf = s.program.nsfCode ?? "Non renseigné";
      const cur = F4.get(nsf) ?? { n: 0, h: 0 };
      F4.set(nsf, { n: cur.n + 1, h: cur.h + h });
    }
  }

  return {
    org,
    year,
    C: { lines: C, line2, total: Math.round(totalC) },
    E: {
      internal: { trainers: E.internal.trainers.size, hours: Math.round(E.internal.hours) },
      external: { trainers: E.external.trainers.size, hours: Math.round(E.external.hours) },
    },
    F1,
    F3,
    F4: [...F4.entries()].sort((a, b) => b[1].h - a[1].h).slice(0, 5),
    sessionsCount: sessions.length,
    invoicesCount: invoices.length,
  };
}
