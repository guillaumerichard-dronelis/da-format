import "server-only";
import { db } from "./db";
import type { EntityKind } from "./entities";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Accès Prisma générique : chaque entité a la même forme (organizationId + champs simples).
export function repo(kind: EntityKind): any {
  switch (kind) {
    case "company":
      return db.company;
    case "learner":
      return db.learner;
    case "trainer":
      return db.trainer;
    case "funder":
      return db.funder;
  }
}

export const includes: Partial<Record<EntityKind, object>> = {
  learner: { company: { select: { name: true } } },
};
