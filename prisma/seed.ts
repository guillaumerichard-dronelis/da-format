import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  if (await db.organization.count()) {
    // Base existante sans compte : on crée l'administrateur de démonstration.
    if (!(await db.user.count())) await createAdmin((await db.organization.findFirstOrThrow()).id);
    return console.log("Données déjà présentes, seed des données ignoré.");
  }
  const org = await db.organization.create({
    data: { name: "Organisme de démonstration", city: "Lyon", nda: "84 69 00000 69" },
  });
  await createAdmin(org.id);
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

async function createAdmin(organizationId: string) {
  const email = process.env.ADMIN_EMAIL ?? "admin@demo.fr";
  const password = process.env.ADMIN_PASSWORD ?? "demo-da-format";
  await db.user.create({ data: { organizationId, email, name: "Administrateur", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`Compte administrateur : ${email} / ${password} (à changer après la première connexion)`);
}

main().finally(() => db.$disconnect());
