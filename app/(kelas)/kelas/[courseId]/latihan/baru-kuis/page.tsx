import Link from "next/link";
import { createAssignment } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { ChapterField } from "@/components/chapter-field";
import { QuizBuilder } from "@/components/quiz-builder";
import { courseChapters } from "@/lib/classroom";
import { getTeachingCourse, requireUser } from "@/lib/access";
import { coursePath } from "@/lib/presentation";

export const metadata = { title: "Buat kuis" };

export default async function CreateQuizPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUser();
  const course = await getTeachingCourse(courseId, user);
  const chapters = await courseChapters(courseId);

  return (
    <>
      <Link className="back-link" href={coursePath(courseId) + "/latihan"}>← Kembali ke latihan</Link>
      <header className="page-heading">
        <p className="eyebrow accent">{course.title}</p>
        <h1>Buat kuis</h1>
        <p className="muted">Kuis pilihan ganda dinilai otomatis begitu peserta mengirim jawaban.</p>
      </header>
      <section className="panel form-panel">
        <ActionForm action={createAssignment.bind(null, courseId)} label="Simpan kuis">
          <input type="hidden" name="kind" value="KUIS" />
          <label htmlFor="title">Judul kuis<input id="title" name="title" maxLength={120} required placeholder="Contoh: Kuis Bab 1 · Jurnal umum" /></label>
          <ChapterField chapters={chapters} />
          <label htmlFor="instructions">Petunjuk <span className="muted">(opsional)</span>
            <textarea id="instructions" name="instructions" rows={3} maxLength={4000} placeholder="Kosongkan untuk memakai petunjuk bawaan." />
          </label>
          <label htmlFor="dueAt">Tenggat (opsional, WIB)<input id="dueAt" name="dueAt" type="datetime-local" /></label>
          <p className="muted small">Jawaban setelah tenggat tetap diterima dan ditandai terlambat.</p>
          <QuizBuilder />
        </ActionForm>
      </section>
    </>
  );
}
