import Link from "next/link";
import { createAssignment } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FileField } from "@/components/file-field";
import { ChapterField } from "@/components/chapter-field";
import { QuizBuilder } from "@/components/quiz-builder";
import { courseChapters } from "@/lib/classroom";
import { getTeachingCourse, requireUser } from "@/lib/access";
import { coursePath } from "@/lib/presentation";

export const metadata = { title: "Buat latihan" };

export default async function CreateAssignmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ jenis?: string }>;
}) {
  const { courseId } = await params;
  const { jenis } = await searchParams;
  const isQuiz = jenis === "kuis";
  const user = await requireUser();
  const course = await getTeachingCourse(courseId, user);
  const chapters = await courseChapters(courseId);
  const base = coursePath(courseId) + "/latihan/baru";

  return (
    <>
      <Link className="back-link" href={coursePath(courseId) + "/latihan"}>← Kembali ke latihan</Link>
      <header className="page-heading">
        <p className="eyebrow accent">{course.title}</p>
        <h1>{isQuiz ? "Buat kuis" : "Buat tugas"}</h1>
        <p className="muted">
          {isQuiz
            ? "Kuis pilihan ganda dinilai otomatis begitu peserta mengirim jawaban."
            : "Peserta mengumpulkan jawaban teks atau berkas, lalu kamu menilai dan memberi umpan balik."}
        </p>
        <nav className="kind-switch" aria-label="Jenis latihan">
          <Link href={base} aria-current={isQuiz ? undefined : "page"}>Tugas</Link>
          <Link href={base + "?jenis=kuis"} aria-current={isQuiz ? "page" : undefined}>Kuis pilihan ganda</Link>
        </nav>
      </header>
      <section className="panel form-panel">
        <ActionForm key={isQuiz ? "kuis" : "tugas"} action={createAssignment.bind(null, courseId)} label={isQuiz ? "Simpan kuis" : "Simpan tugas"}>
          <input type="hidden" name="kind" value={isQuiz ? "KUIS" : "TUGAS"} />
          <label htmlFor="title">{isQuiz ? "Judul kuis" : "Judul tugas"}
            <input id="title" name="title" maxLength={120} required placeholder={isQuiz ? "Contoh: Kuis Bab 1 · Jurnal umum" : "Contoh: Membaca tabel frekuensi"} />
          </label>
          <ChapterField chapters={chapters} />
          {isQuiz ? (
            <label htmlFor="instructions">Petunjuk <span className="muted">(opsional)</span>
              <textarea id="instructions" name="instructions" rows={3} maxLength={4000} placeholder="Kosongkan untuk memakai petunjuk bawaan." />
            </label>
          ) : (
            <label htmlFor="instructions">Instruksi<textarea id="instructions" name="instructions" rows={7} maxLength={4000} required /></label>
          )}
          <label htmlFor="dueAt">Tenggat (opsional, WIB)<input id="dueAt" name="dueAt" type="datetime-local" /></label>
          <p className="muted small">Jawaban setelah tenggat tetap diterima dan ditandai terlambat.</p>
          {isQuiz ? <QuizBuilder /> : <FileField label="Berkas detail tugas (opsional)" />}
        </ActionForm>
      </section>
    </>
  );
}
