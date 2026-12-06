import Link from "next/link";
import { AssignmentList } from "@/components/assignment-list";
import { ActivityBars, AgreementTable, countPass, PassStackBar, ProgressCell, ScoreBands } from "@/components/charts";
import { Flash } from "@/components/flash";
import { PassBadge } from "@/components/pass-status";
import { listAssignments } from "@/lib/classroom";
import { getCourse, requireUser } from "@/lib/access";
import { db } from "@/lib/db";
import { latestReviewByStudent } from "@/lib/evaluation";
import { studentGraduation } from "@/lib/report";
import { coursePath, lastNDays } from "@/lib/presentation";
import { Count } from "@/components/ui/corbel";
import { StudentCourse } from "@/components/student-course";
import { CourseHero } from "@/components/course-hero";

export const metadata = { title: "Dashboard kelas" };

export default async function CoursePage({ params, searchParams }: { params: Promise<{ courseId: string }>; searchParams: Promise<{ ok?: string; tab?: string }> }) {
  const { courseId } = await params;
  const { ok, tab } = await searchParams;
  const user = await requireUser();
  const course = await getCourse(courseId, user);
  const isTeacher = course.teacherId === user.id;
  if (!isTeacher) {
    const [assignments, materials, teacher, graduation] = await Promise.all([
      listAssignments(courseId, user.id),
      db.material.findMany({
        where: { courseId },
        select: { id: true, title: true, chapter: true, createdAt: true, completions: { where: { studentId: user.id }, select: { studentId: true } } },
      }),
      db.user.findUniqueOrThrow({ where: { id: course.teacherId }, select: { name: true } }),
      studentGraduation(db, courseId, user.id),
    ]);
    return (
      <>
        <Flash ok={ok} />
        <StudentCourse course={{ ...course, teacher }} materials={materials} assignments={assignments} graduation={graduation} studentName={user.name} tab={tab === "nilai" ? "nilai" : "kursus"} />
      </>
    );
  }

  const [assignments, enrollments, materialCount, completions, openFollowUps, review] = await Promise.all([
    listAssignments(courseId, isTeacher ? undefined : user.id),
    isTeacher ? db.enrollment.findMany({
      where: { courseId },
      select: { studentId: true, student: { select: { name: true } } },
      orderBy: { student: { name: "asc" } },
    }) : [],
    db.material.count({ where: { courseId } }),
    db.materialCompletion.findMany({
      where: { material: { courseId }, ...(isTeacher ? {} : { studentId: user.id }) },
      select: { studentId: true },
    }),
    isTeacher ? db.followUp.findMany({ where: { courseId, status: "OPEN" }, select: { studentId: true } }) : [],
    isTeacher ? latestReviewByStudent(db, courseId) : null,
  ]);

  const submissions = assignments.flatMap((assignment) => assignment.submissions);
  const graded = submissions.filter(({ score }) => score !== null).length;
  const days = lastNDays(14);
  const daily = days.map((day) =>
    submissions.filter(({ submittedAt }) => {
      const date = new Date(submittedAt);
      return date >= day && date < new Date(day.getTime() + 86_400_000);
    }).length
  );
  const nameOf = new Map(enrollments.map(({ studentId, student }) => [studentId, student.name]));
  const gradedPct = submissions.length ? Math.round((graded / submissions.length) * 100) : 0;
  const counts: [string, string | number, string?][] = isTeacher
    ? [
        ["Peserta", enrollments.length],
        ["Latihan tersedia", assignments.length],
        ["Jawaban terkumpul", submissions.length],
        ["Jawaban dinilai", graded + " / " + submissions.length, gradedPct + "% dari jawaban terkumpul"],
      ]
    : [
        ["Latihan tersedia", assignments.length],
        ["Jawaban terkumpul", submissions.length],
        ["Jawaban dinilai", graded],
        ["Materi selesai", completions.length + " / " + materialCount],
      ];

  const decisions = countPass(enrollments.map(({ studentId }) => review?.evaluation.get(studentId)));
  const pairs = enrollments.flatMap(({ studentId }) => {
    const prediction = review?.prediction.get(studentId);
    const decision = review?.evaluation.get(studentId);
    return prediction && decision ? [{ prediction, decision }] : [];
  });

  return (
    <>
      <Flash ok={ok} />
      <CourseHero title={course.title} description={course.description}
        chips={["Prima Bina Insani", "Ringkasan pengajar", enrollments.length + " peserta"]}
        action={<Link className="button on-hero" href={coursePath(courseId) + "/latihan/baru"}><span aria-hidden="true">+</span> Buat latihan</Link>} />
      <div className="stats stats-four" aria-label="Ringkasan kelas">
        {counts.map(([label, count, note]) => <article key={label} className="stat"><span>{label}</span><strong>{typeof count === "number" ? <Count value={count} /> : count}</strong>{note && <small>{note}</small>}</article>)}
      </div>
      {isTeacher && (
        <section className="panel activity-panel" aria-labelledby="pengumpulan">
          <div className="activity-head">
            <h2 id="pengumpulan">Pengumpulan jawaban</h2>
            <p className="muted">{daily.reduce((sum, count) => sum + count, 0)} jawaban dalam 14 hari terakhir</p>
          </div>
          <ActivityBars counts={daily} days={days} />
        </section>
      )}
      <section className="section" aria-labelledby="daftar-latihan">
        <div className="section-heading">
          <h2 id="daftar-latihan">Daftar latihan</h2>
        </div>
        <AssignmentList assignments={assignments} courseId={courseId} isTeacher={isTeacher} />
      </section>
      {isTeacher && (
        <section className="section" aria-labelledby="progres">
          <div className="section-heading"><h2 id="progres">Progres peserta</h2></div>
          <div className="panel table-wrap" tabIndex={0} role="region" aria-label="Tabel progres peserta">
            <table>
              <thead><tr><th scope="col">Peserta</th><th scope="col">Materi selesai</th><th scope="col">Dikumpulkan</th><th scope="col">Dinilai</th><th scope="col">Tindak lanjut</th><th scope="col">Prediksi</th><th scope="col">Keputusan</th></tr></thead>
              <tbody>
                {enrollments.length ? enrollments.map(({ studentId, student }) => {
                  const work = submissions.filter((submission) => submission.studentId === studentId);
                  return (
                    <tr key={studentId}>
                      <th scope="row"><Link className="inline-link" href={coursePath(courseId) + "/peserta/" + studentId}>{student.name}</Link></th>
                      <td><ProgressCell value={completions.filter((done) => done.studentId === studentId).length} total={materialCount} /></td>
                      <td><ProgressCell value={work.length} total={assignments.length} /></td>
                      <td>{work.filter(({ score }) => score !== null).length} / {assignments.length}</td>
                      <td>{openFollowUps.filter((item) => item.studentId === studentId).length || "–"}</td>
                      <td><PassBadge status={review?.prediction.get(studentId)} /></td>
                      <td><PassBadge status={review?.evaluation.get(studentId)} /></td>
                    </tr>
                  );
                }) : <tr><td colSpan={7}>Belum ada peserta di kelas ini.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {isTeacher && (
        <section className="section" aria-labelledby="kelulusan-kelas">
          <div className="section-heading"><h2 id="kelulusan-kelas">Keputusan kelulusan</h2></div>
          <div className="panel class-pass">
            <PassStackBar counts={decisions} label="Keputusan pengajar di kelas ini" />
            <p className="muted small-gap">Dihitung dari keputusan pengajar terbaru per peserta, bukan dari prediksi.</p>
          </div>
          <div className="panel section-gap">
            <div className="agreement-head"><h3>Prediksi dibanding keputusan</h3></div>
            <AgreementTable pairs={pairs} />
          </div>
        </section>
      )}
      {isTeacher && assignments.length > 0 && (
        <section className="section" aria-labelledby="sebaran-nilai">
          <div className="section-heading"><h2 id="sebaran-nilai">Sebaran nilai per latihan</h2></div>
          <div className="panel list-panel">
            {assignments.map((assignment) => {
              const scores = assignment.submissions.flatMap(({ score, studentId }) =>
                score === null ? [] : [{ score, name: nameOf.get(studentId) ?? "Peserta" }]);
              return (
                <article className="task-row" key={assignment.id}>
                  <div className="task-main"><h3>{assignment.title}</h3><p>{scores.length} dinilai dari {assignment.submissions.length} jawaban</p></div>
                  <ScoreBands scores={scores} />
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
