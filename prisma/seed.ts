import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  if (await db.organization.count()) return console.log("Données déjà présentes, seed ignoré.");
  const org = await db.organization.create({
    data: { name: "Organisme de démonstration", city: "Lyon", nda: "84 69 00000 69" },
  });
  const cat = await db.category.create({ data: { organizationId: org.id, name: "Management" } });
  await db.program.createMany({
    data: [
      {
        organizationId: org.id, categoryId: cat.id, reference: "MGT-01", title: "Manager une équipe au quotidien",
        durationHours: 14, durationDays: 2, priceExclTax: 1190, isPublished: true,
        objectives: "Adopter une posture de manager\nConduire un entretien individuel\nDéléguer efficacement",
        prerequisites: "Aucun", targetAudience: "Managers de proximité",
      },
      {
        organizationId: org.id, reference: "BUR-02", title: "Excel : tableaux croisés dynamiques",
        durationHours: 7, durationDays: 1, priceExclTax: 450,
      },
    ],
  });
  await db.company.create({ data: { organizationId: org.id, name: "Entreprise Exemple SAS", city: "Villeurbanne" } });
  console.log("Seed terminé.");
}

main().finally(() => db.$disconnect());
