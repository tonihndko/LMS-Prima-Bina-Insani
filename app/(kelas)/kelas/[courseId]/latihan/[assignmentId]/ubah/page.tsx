import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAssignment, updateAssignment } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FileField } from "@/components/file-field";
import { ChapterField } from "@/components/chapter-field";
import { QuizBuilder } from "@/components/quiz-builder";
import { courseChapters } from "@/lib/classroom";
import { getTeachingCourse, requireUser } from "@/lib/access";
import { attachmentMetadata } from "@/lib/attachments";
import { db } from "@/lib/db";
import { assignmentPath, toJakartaInput } from "@/lib/presentation";

export const metadata = { title: "Ubah latihan" };

export default async function EditAssignmentPage({ params }: { params: Promise<{ courseId: string; assignmentId: string }> }) {
  const { courseId, assignmentId } = await params;
  const user = await requireUser();
  const course = await getTeachingCourse(courseId, user);
  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, courseId },
    select: { kind: true, questions: { orderBy: { position: "asc" }, select: { prompt: true, options: true, correctIndex: true } }, title: true, chapter: true, instructions: true, dueAt: true, files: { select: attachmentMetadata }, _count: { select: { submissions: true } } },
  });
  if (!assignment) notFound();
  const chapters = await courseChapters(courseId);
  const isQuiz = assignment.kind === "KUIS";
  const answered = assignment._count.submissions > 0;
  const noun = isQuiz ? "kuis" : "tugas";

  return (
    <>
      <Link className="back-link" href={assignmentPath(courseId, assignmentId)}>← Kembali ke {noun}</Link>
      <header className="page-heading">
        <p className="eyebrow accent">{course.title}</p><h1>Ubah {noun}</h1>
        {answered && (
          <p className="note-box" role="note">
            {isQuiz
              ? "Sudah ada " + assignment._count.submissions + " peserta yang mengerjakan, jadi soal dan kunci jawaban dikunci agar nilai tetap adil. Judul, bab, petunjuk, dan tenggat masih bisa diubah."
              : "Sudah ada " + assignment._count.submissions + " jawaban. Ubah instruksi hanya untuk perbaikan kecil agar penilaian tetap adil."}
          </p>
        )}
      </header>
      <section className="panel form-panel">
        <ActionForm action={updateAssignment.bind(null, courseId, assignmentId)} label="Simpan perubahan">
          <label htmlFor="title">Judul {noun}<input id="title" name="title" maxLength={120} required defaultValue={assignment.title} /></label>
          <ChapterField chapters={chapters} defaultValue={assignment.chapter} />
          <label htmlFor="instructions">{isQuiz ? "Petunjuk" : "Instruksi"}<textarea id="instructions" name="instructions" rows={isQuiz ? 3 : 7} maxLength={4000} required={!isQuiz} defaultValue={assignment.instructions} /></label>
          <label htmlFor="dueAt">Tenggat (opsional, WIB)<input id="dueAt" name="dueAt" type="datetime-local" defaultValue={toJakartaInput(assignment.dueAt)} /></label>
          <p className="muted small">Kosongkan untuk menghapus tenggat. Jawaban setelah tenggat tetap diterima dan ditandai terlambat.</p>
          {isQuiz && !answered && <QuizBuilder initial={assignment.questions} />}
          {assignment.files.length > 0 && (
            <fieldset className="file-remove">
              <legend>Berkas detail tugas saat ini</legend>
              {assignment.files.map((file) => (
                <label key={file.id} className="check-row">
                  <input type="checkbox" name="removeFiles" value={file.id} /> Hapus {file.filename}
                </label>
              ))}
            </fieldset>
          )}
          {!isQuiz && <FileField label="Tambah berkas detail tugas (opsional)" />}
        </ActionForm>
      </section>
      <section className="section panel form-panel danger-panel" aria-labelledby="hapus-latihan">
        <h2 id="hapus-latihan">Hapus {noun}</h2>
        {assignment._count.submissions > 0 ? (
          <p className="muted">
            {isQuiz ? "Kuis" : "Tugas"} ini tidak dapat dihapus karena sudah memiliki {assignment._count.submissions} jawaban peserta. Menghapusnya akan menghilangkan nilai dan umpan balik.
          </p>
        ) : (
          <>
            <p className="muted">Belum ada jawaban untuk {noun} ini. {isQuiz ? "Kuis beserta soalnya" : "Tugas"} akan dihapus permanen.</p>
            <ActionForm action={deleteAssignment.bind(null, courseId, assignmentId)} label={"Hapus " + noun} danger>
              <label className="check-row"><input type="checkbox" name="confirm" value="yes" required /> Saya paham {noun} ini tidak dapat dikembalikan.</label>
            </ActionForm>
          </>
        )}
      </section>
    </>
  );
}
