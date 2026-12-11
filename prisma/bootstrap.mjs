// Premier démarrage en production : crée l'organisme et le compte administrateur.
// Usage : ORG_NAME="Mon organisme" ADMIN_EMAIL=... ADMIN_PASSWORD=... node prisma/bootstrap.mjs
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const { ORG_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

try {
  if (await db.user.count({ where: { role: "ADMIN" } })) {
    console.log("Un administrateur existe déjà : rien à faire.");
  } else {
    if (!ADMIN_EMAIL || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ADMIN_EMAIL)) throw new Error("ADMIN_EMAIL manquant ou invalide");
    if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || ADMIN_PASSWORD === "demo-da-format")
      throw new Error("ADMIN_PASSWORD manquant ou trop court (12 caractères minimum)");
    const org =
      (await db.organization.findFirst()) ??
      (await db.organization.create({ data: { name: ORG_NAME?.trim() || "Mon organisme de formation" } }));
    await db.user.create({
      data: {
        organizationId: org.id,
        email: ADMIN_EMAIL.toLowerCase(),
        name: "Administrateur",
        role: "ADMIN",
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      },
    });
    console.log(`Organisme « ${org.name} » prêt. Administrateur : ${ADMIN_EMAIL.toLowerCase()}`);
  }
} catch (e) {
  console.error(`Échec : ${e.message}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
