import Link from "next/link";
import { Flash } from "@/components/flash";
import { AssignmentList } from "@/components/assignment-list";
import { getCourse, requireUser } from "@/lib/access";
import { listAssignments } from "@/lib/classroom";
import { byChapter, coursePath } from "@/lib/presentation";

export const metadata = { title: "Latihan" };

export default async function AssignmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { courseId } = await params;
  const { ok } = await searchParams;
  const user = await requireUser();
  const course = await getCourse(courseId, user);
  const isTeacher = user.role === "TEACHER";
  const assignments = await listAssignments(courseId, isTeacher ? undefined : user.id);

  return (
    <>
      <Flash ok={ok} />
      <header className="page-heading section-toolbar">
        <div><p className="eyebrow accent">{course.title}</p><h1>Latihan</h1><p className="muted">Tugas dan kuis pilihan ganda per bab, beserta status pengumpulan.</p></div>
        {isTeacher && (
          <div className="action-row">
            <Link className="button secondary" href={coursePath(courseId) + "/latihan/baru?jenis=kuis"}>Buat kuis</Link>
            <Link className="button primary" href={coursePath(courseId) + "/latihan/baru"}>Buat tugas</Link>
          </div>
        )}
      </header>
      {assignments.length ? byChapter(assignments).map(([chapter, list]) => (
        <section key={chapter} className="chapter-group" aria-label={chapter}>
          <h2 className="chapter-title">{chapter}</h2>
          <AssignmentList assignments={list} courseId={courseId} isTeacher={isTeacher} />
        </section>
      )) : <AssignmentList assignments={assignments} courseId={courseId} isTeacher={isTeacher} />}
    </>
  );
}
