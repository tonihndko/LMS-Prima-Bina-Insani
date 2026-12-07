import Link from "next/link";
import { createAssignment } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FileField } from "@/components/file-field";
import { ChapterField } from "@/components/chapter-field";
import { courseChapters } from "@/lib/classroom";
import { getTeachingCourse, requireUser } from "@/lib/access";
import { coursePath } from "@/lib/presentation";

export const metadata = { title: "Buat tugas" };

export default async function CreateTaskPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const user = await requireUser();
  const course = await getTeachingCourse(courseId, user);
  const chapters = await courseChapters(courseId);

  return (
    <>
      <Link className="back-link" href={coursePath(courseId) + "/latihan"}>← Kembali ke latihan</Link>
      <header className="page-heading">
        <p className="eyebrow accent">{course.title}</p>
        <h1>Buat tugas</h1>
        <p className="muted">Peserta mengumpulkan jawaban teks atau berkas, lalu kamu menilai dan memberi umpan balik.</p>
      </header>
      <section className="panel form-panel">
        <ActionForm action={createAssignment.bind(null, courseId)} label="Simpan tugas">
          <input type="hidden" name="kind" value="TUGAS" />
          <label htmlFor="title">Judul tugas<input id="title" name="title" maxLength={120} required placeholder="Contoh: Membaca tabel frekuensi" /></label>
          <ChapterField chapters={chapters} />
          <label htmlFor="instructions">Instruksi<textarea id="instructions" name="instructions" rows={7} maxLength={4000} required /></label>
          <label htmlFor="dueAt">Tenggat (opsional, WIB)<input id="dueAt" name="dueAt" type="datetime-local" /></label>
          <p className="muted small">Jawaban setelah tenggat tetap diterima dan ditandai terlambat.</p>
          <FileField label="Berkas detail tugas (opsional)" />
        </ActionForm>
      </section>
    </>
  );
}
