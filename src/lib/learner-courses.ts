import "server-only";
import { db } from "@/lib/db";

const access = (learnerId: string) => ({
  sessions: {
    some: {
      session: { status: { not: "CANCELLED" as const }, enrollments: { some: { learnerId, status: { in: ["PRE_REGISTERED" as const, "CONFIRMED" as const] } } } },
    },
  },
});

/** Parcours accessibles au stagiaire (via les sessions auxquelles il est inscrit). */
export function learnerCourses(learnerId: string, organizationId: string) {
  return db.course.findMany({
    where: { organizationId, ...access(learnerId) },
    orderBy: { title: "asc" },
    include: { modules: { orderBy: [{ position: "asc" }, { id: "asc" }], include: { progress: { where: { learnerId } } } } },
  });
}

export function learnerCourse(courseId: string, learnerId: string, organizationId: string) {
  return db.course.findFirst({
    where: { id: courseId, organizationId, ...access(learnerId) },
    include: { modules: { orderBy: [{ position: "asc" }, { id: "asc" }], include: { progress: { where: { learnerId } } } } },
  });
}

export async function learnerModule(moduleId: string, learnerId: string, organizationId: string) {
  return db.courseModule.findFirst({ where: { id: moduleId, course: { organizationId, ...access(learnerId) } } });
}
