import "server-only";
import { db } from "./db";

// Nama bab yang sudah dipakai di kelas, untuk saran isian di form.
export async function courseChapters(courseId: string) {
  const [materials, assignments] = await Promise.all([
    db.material.findMany({ where: { courseId, chapter: { not: null } }, distinct: ["chapter"], select: { chapter: true } }),
    db.assignment.findMany({ where: { courseId, chapter: { not: null } }, distinct: ["chapter"], select: { chapter: true } }),
  ]);
  return [...new Set([...materials, ...assignments].map(({ chapter }) => chapter as string))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
}

export function listAssignments(courseId: string, studentId?: string) {
  return db.assignment.findMany({
    where: { courseId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      kind: true,
      title: true,
      chapter: true,
      createdAt: true,
      dueAt: true,
      submissions: {
        where: studentId ? { studentId } : undefined,
        select: { studentId: true, score: true, submittedAt: true },
      },
    },
  });
}
