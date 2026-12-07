import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { Flash } from "@/components/flash";
import { notFound } from "next/navigation";
import { submitAnswer, submitQuiz } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { FileField } from "@/components/file-field";
import { FileList } from "@/components/file-list";
import { attachmentMetadata } from "@/lib/attachments";
import { KindBadge, Status } from "@/components/status";
import { QuizKey, QuizSheet } from "@/components/quiz-view";
import { getCourse, requireUser } from "@/lib/access";
import { db } from "@/lib/db";
import { assignmentPath, coursePath, displayDate } from "@/lib/presentation";

export const metadata = { title: "Detail latihan" };

export default async function AssignmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; assignmentId: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { courseId, assignmentId } = await params;
  const { ok } = await searchParams;
  const user = await requireUser();
  const course = await getCourse(courseId, user);
  const isTeacher = course.teacherId === user.id;
  const assignment = await db.assignment.findFirst({
    where: { id: assignmentId, courseId },
    include: {
      files: { select: attachmentMetadata },
      questions: { orderBy: { position: "asc" } },
      submissions: {
        where: isTeacher ? undefined : { studentId: user.id },
        include: { student: { select: { name: true } }, files: { select: attachmentMetadata } },
        orderBy: [{ score: { sort: "asc", nulls: "first" } }, { submittedAt: "asc" }],
      },
    },
  });
  if (!assignment) notFound();

  const ownSubmission = isTeacher ? null : assignment.submissions[0];
  const isQuiz = assignment.kind === "KUIS";
  const questions = assignment.questions;
  // Persentase peserta yang menjawab benar per soal, untuk pengajar.
  const stats = isTeacher && isQuiz && assignment.submissions.length
    ? questions.map((q, i) => Math.round(
      (assignment.submissions.filter(({ choices }) => choices[i] === q.correctIndex).length / assignment.submissions.length) * 100))
    : undefined;
  // Kunci jawaban dibuka untuk peserta setelah tenggat lewat, agar tidak tersebar ke peserta yang belum mengerjakan.
  const revealKey = assignment.dueAt !== null && assignment.dueAt < new Date();
  return (
    <>
      <Breadcrumb items={[
        { href: "/kelas", label: "Kelas saya" },
        { href: coursePath(courseId), label: course.title },
        { href: coursePath(courseId) + "/latihan", label: "Latihan" },
        { href: assignmentPath(courseId, assignmentId), label: assignment.title },
      ]} />
      <Flash ok={ok} />
      <header className="page-heading">
        <p className="eyebrow accent">{course.title}</p>
        <h1>{assignment.title} <KindBadge kind={assignment.kind} /></h1>
        {assignment.dueAt && <p className="muted">Tenggat {displayDate(assignment.dueAt)}</p>}
        {!isTeacher && <Status submission={ownSubmission} dueAt={assignment.dueAt} />}
        {isTeacher && (
          <div className="action-row">
            <Link className="button secondary compact" href={assignmentPath(courseId, assignmentId) + "/ubah"}>{isQuiz ? "Ubah kuis" : "Ubah tugas"}</Link>
          </div>
        )}
      </header>
      <section className="panel text-panel">
        <h2>{isQuiz ? "Petunjuk kuis" : "Instruksi tugas"}</h2>
        <p className="prose">{assignment.instructions}</p>
        {isQuiz && <p className="muted small">{questions.length} soal pilihan ganda · nilai dihitung otomatis</p>}
        {assignment.files.length > 0 && (
          <>
            <h3>Berkas detail tugas</h3>
            <FileList files={assignment.files} />
          </>
        )}
      </section>
      {isTeacher && isQuiz && (
        <section className="section panel text-panel" aria-labelledby="kunci">
          <h2 id="kunci">Soal dan kunci jawaban</h2>
          {questions.length ? <QuizKey questions={questions} stats={stats} /> : <p className="muted">Kuis ini belum memiliki soal.</p>}
        </section>
      )}
      {isTeacher ? (
        <section className="section" aria-labelledby="jawaban">
          <div className="section-heading"><h2 id="jawaban">Jawaban peserta</h2></div>
          <div className="panel list-panel">
            {assignment.submissions.length ? assignment.submissions.map((submission) => (
              <article className="task-row" key={submission.id}>
                <span className="avatar person-avatar" aria-hidden="true">{submission.student.name.slice(0, 1).toUpperCase()}</span>
                <div className="task-main">
                  <h3>{submission.student.name}</h3>
                  <p>Dikirim {displayDate(submission.submittedAt)}{submission.score !== null ? " · Nilai " + submission.score + "/100" : ""}</p>
                </div>
                <Status submission={submission} dueAt={assignment.dueAt} />
                <Link className="button compact secondary" href={assignmentPath(courseId, assignmentId) + "/jawaban/" + submission.id}>
                  {isQuiz ? "Lihat jawaban" : submission.score === null ? "Beri nilai" : "Lihat penilaian"}
                </Link>
              </article>
            )) : <p className="empty">Belum ada jawaban yang masuk.</p>}
          </div>
        </section>
      ) : isQuiz ? (
        ownSubmission ? (
          <section className="section panel text-panel">
            <h2>Hasil kuis</h2>
            <p className="muted">Dikirim {displayDate(ownSubmission.submittedAt)}</p>
            <p className="score">{ownSubmission.score ?? 0}<small> / 100</small></p>
            {ownSubmission.feedback && <p className="prose">{ownSubmission.feedback}</p>}
            {!revealKey && (
              <p className="muted small">
                {assignment.dueAt ? "Kunci jawaban dibuka setelah tenggat " + displayDate(assignment.dueAt) + "." : "Kunci jawaban tidak ditampilkan agar kuis tetap adil bagi peserta lain."}
              </p>
            )}
            <QuizKey questions={questions} choices={ownSubmission.choices} revealKey={revealKey} chosenLabel="Jawabanmu" />
          </section>
        ) : (
          <section className="section panel form-panel">
            <h2>Kerjakan kuis</h2>
            <p className="muted">Pilih satu jawaban untuk setiap soal. Kuis hanya bisa dikirim sekali dan nilainya langsung keluar.</p>
            {assignment.dueAt && assignment.dueAt < new Date() && (
              <p className="note-box" role="note">Tenggat sudah lewat. Jawabanmu tetap diterima, tetapi akan ditandai terlambat.</p>
            )}
            {questions.length ? (
              <ActionForm action={submitQuiz.bind(null, courseId, assignmentId)} label="Kirim jawaban kuis">
                <QuizSheet questions={questions.map(({ id, prompt, options }) => ({ id, prompt, options }))} />
              </ActionForm>
            ) : <p className="muted">Pengajar belum menambahkan soal.</p>}
          </section>
        )
      ) : ownSubmission ? (
        <>
          <section className="section panel text-panel">
            <h2>Jawaban saya</h2>
            <p className="muted">Dikirim {displayDate(ownSubmission.submittedAt)}</p>
            {ownSubmission.answer && <p className="prose">{ownSubmission.answer}</p>}
            <FileList files={ownSubmission.files} />
          </section>
          <section className="section panel text-panel">
            <h2>Hasil penilaian</h2>
            {ownSubmission.score !== null ? (
              <>
                <p className="score">{ownSubmission.score}<small> / 100</small></p>
                <h3>Umpan balik pengajar</h3>
                <p className="prose">{ownSubmission.feedback}</p>
              </>
            ) : <p className="muted">Jawabanmu sudah diterima dan sedang menunggu diperiksa pengajar.</p>}
          </section>
        </>
      ) : (
        <section className="section panel form-panel">
          <h2>Kumpulkan jawaban</h2>
          <p className="muted">Kirim jawaban teks, berkas, atau keduanya. Setiap latihan menerima satu pengumpulan.</p>
          {assignment.dueAt && assignment.dueAt < new Date() && (
            <p className="note-box" role="note">Tenggat sudah lewat. Jawabanmu tetap diterima, tetapi akan ditandai terlambat.</p>
          )}
          <ActionForm action={submitAnswer.bind(null, courseId, assignmentId)} label="Kirim jawaban">
            <label htmlFor="answer">Jawaban<textarea id="answer" name="answer" rows={7} maxLength={5000} placeholder="Tulis jawabanmu di sini…" /></label>
            <FileField label="Lampirkan berkas pekerjaan" />
          </ActionForm>
        </section>
      )}
    </>
  );
}
