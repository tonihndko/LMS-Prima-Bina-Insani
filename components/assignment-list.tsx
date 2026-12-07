import Link from "next/link";
import type { listAssignments } from "@/lib/classroom";
import { assignmentPath, displayDate } from "@/lib/presentation";
import { KindBadge, Status } from "./status";

export function AssignmentList({
  assignments,
  courseId,
  isTeacher,
}: {
  assignments: Awaited<ReturnType<typeof listAssignments>>;
  courseId: string;
  isTeacher: boolean;
}) {
  return (
    <div className="panel list-panel">
      {assignments.length ? assignments.map((assignment) => {
        const href = assignmentPath(courseId, assignment.id);
        const submission = assignment.submissions[0];
        return (
          <article key={assignment.id} className="task-row">
            <div className={"task-icon" + (assignment.kind === "KUIS" ? " task-icon-quiz" : "")} aria-hidden="true">
              {assignment.kind === "KUIS"
                ? <svg viewBox="0 0 24 24" fill="none"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                : <svg viewBox="0 0 24 24" fill="none"><path d="M7 3h7l4 4v14H6V3h1Zm6 0v5h5M9 12h6m-6 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            </div>
            <div className="task-main">
              <h3><Link href={href}>{assignment.title}</Link> <KindBadge kind={assignment.kind} /></h3>
              <p>{isTeacher
                ? assignment.submissions.length + " terkumpul · " + assignment.submissions.filter(({ score }) => score !== null).length + " dinilai"
                : displayDate(assignment.createdAt)}
                {assignment.dueAt && " · Tenggat " + displayDate(assignment.dueAt)}</p>
            </div>
            {!isTeacher && <Status submission={submission} dueAt={assignment.dueAt} />}
            <Link className="button compact secondary" href={href}>
              {isTeacher ? "Lihat jawaban" : submission ? (assignment.kind === "KUIS" ? "Lihat nilai" : "Lihat latihan") : "Kerjakan"}
            </Link>
          </article>
        );
      }) : (
        <p className="empty empty-rich">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><path d="M7 3h7l4 4v14H6V3h1Zm6 0v5h5M9 12h6m-6 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Belum ada latihan di kelas ini.{isTeacher ? " Buat tugas atau kuis pertama dari tombol di atas." : " Jawaban akan muncul di sini saat pengajar menambahkan latihan."}
        </p>
      )}
    </div>
  );
}
