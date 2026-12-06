import Link from "next/link";
import { redirect } from "next/navigation";
import { courseAccess, requireUser } from "@/lib/access";
import { db } from "@/lib/db";
import { assignmentPath, coursePath, courseScenes, displayDate } from "@/lib/presentation";
import ReadingMorphCard from "@/components/ui/reading-morph-card";
import { Count } from "@/components/ui/corbel";

export const metadata = { title: "Kelas saya" };

type Viewer = Awaited<ReturnType<typeof requireUser>>;

export default async function CoursesPage() {
  const user = await requireUser();
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role === "TEACHER") return <TeacherHome user={user} />;
  const courses = await db.course.findMany({
    where: courseAccess(user),
    orderBy: { title: "asc" },
    select: {
      id: true, title: true, description: true,
      teacher: { select: { name: true } },
      materials: { select: { completions: { where: { studentId: user.id }, select: { studentId: true } } } },
      assignments: { select: { dueAt: true, submissions: { where: { studentId: user.id }, select: { score: true } } } },
    },
  });
  if (courses.length === 1) redirect(coursePath(courses[0].id));
  const now = new Date();
  const shortDate = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
  const summary = (course: (typeof courses)[number]) => {
    const done = course.materials.filter(({ completions }) => completions.length).length;
    const sent = course.assignments.filter(({ submissions }) => submissions.length);
    const scores = sent.flatMap(({ submissions }) => submissions[0].score === null ? [] : [submissions[0].score]);
    const next = course.assignments
      .filter(({ dueAt, submissions }) => dueAt && dueAt > now && !submissions.length)
      .map(({ dueAt }) => dueAt!)
      .sort((a, b) => a.getTime() - b.getTime())[0];
    return [
      { value: course.materials.length ? Math.round((done / course.materials.length) * 100) + "%" : "–", label: "Materi" },
      { value: sent.length + "/" + course.assignments.length, label: "Latihan" },
      { value: scores.length ? String(Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)) : "–", label: "Nilai" },
      { value: next ? shortDate.format(next) : "–", label: "Tenggat", restOnly: true },
    ];
  };

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">Ruang belajar</p>
        <h1>Kelas saya</h1>
        <p className="muted">Pilih kelas yang ingin kamu buka.</p>
      </header>
      {courses.length ? (
        <div className="morph-grid">
          {courses.map((course) => (
            <ReadingMorphCard
              key={course.id}
              title={course.title}
              author={"Pengajar: " + course.teacher.name}
              synopsis={course.description}
              stats={summary(course)}
              scenes={courseScenes(course.title)}
              href={coursePath(course.id)}
              width="100%"
              height="440px"
            />
          ))}
        </div>
      ) : (
        <div className="panel list-panel">
          <p className="empty empty-rich">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><path d="M4 5h16v14H4V5Zm3 4h10M7 13h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Belum ada kelas untuk akun ini. Hubungi admin untuk penempatan.
          </p>
        </div>
      )}
    </>
  );
}

// Halaman awal pengajar: pekerjaan yang menunggu di semua kelas yang diajar, bukan sekadar daftar kelas seperti peserta.
async function TeacherHome({ user }: { user: Viewer }) {
  const [courses, waiting, decided] = await Promise.all([
    db.course.findMany({
      where: { teacherId: user.id },
      orderBy: { title: "asc" },
      select: {
        id: true, title: true, description: true,
        _count: { select: { assignments: true, materials: true, enrollments: true } },
      },
    }),
    db.submission.findMany({
      where: { score: null, assignment: { course: { teacherId: user.id } } },
      orderBy: { submittedAt: "asc" },
      select: {
        id: true, submittedAt: true,
        student: { select: { name: true } },
        assignment: { select: { id: true, title: true, courseId: true, course: { select: { title: true } } } },
      },
    }),
    db.evaluation.findMany({
      where: { course: { teacherId: user.id } },
      distinct: ["courseId", "studentId"],
      select: { courseId: true },
    }),
  ]);
  const waitingIn = (courseId: string) => waiting.filter((item) => item.assignment.courseId === courseId).length;
  const undecidedIn = (courseId: string, enrolled: number) => Math.max(0, enrolled - decided.filter((item) => item.courseId === courseId).length);
  const participants = courses.reduce((sum, course) => sum + course._count.enrollments, 0);
  const stats = [
    ["Kelas diajar", courses.length],
    ["Peserta", participants],
    ["Menunggu dinilai", waiting.length],
    ["Belum diputuskan", courses.reduce((sum, course) => sum + undecidedIn(course.id, course._count.enrollments), 0)],
  ] as const;

  return (
    <>
      <header className="page-heading">
        <h1>Dasbor pengajar</h1>
        <p className="muted">Jawaban yang perlu dinilai dan kelas yang kamu ajar.</p>
      </header>
      <div className="stats stats-four" aria-label="Ringkasan pengajar">
        {stats.map(([label, value]) => <article className="stat" key={label}><span>{label}</span><strong><Count value={value} /></strong></article>)}
      </div>
      <section className="section" aria-labelledby="perlu-dinilai">
        <div className="section-heading"><h2 id="perlu-dinilai">Perlu dinilai</h2></div>
        <div className="panel list-panel">
          {waiting.length ? waiting.slice(0, 10).map((item) => (
            <article className="task-row" key={item.id}>
              <span className="avatar person-avatar" aria-hidden="true">{item.student.name.slice(0, 1).toUpperCase()}</span>
              <div className="task-main">
                <h3>{item.student.name} · {item.assignment.title}</h3>
                <p>{item.assignment.course.title} · dikirim {displayDate(item.submittedAt)}</p>
              </div>
              <Link className="button compact secondary" href={assignmentPath(item.assignment.courseId, item.assignment.id) + "/jawaban/" + item.id}>Beri nilai</Link>
            </article>
          )) : <p className="empty">Semua jawaban sudah dinilai.</p>}
          {waiting.length > 10 && <p className="empty">Dan {waiting.length - 10} jawaban lain. Buka kelasnya untuk melihat semua.</p>}
        </div>
      </section>
      <section className="section" aria-labelledby="kelas-diajar">
        <div className="section-heading"><h2 id="kelas-diajar">Kelas yang diajar</h2></div>
        {courses.length ? (
          <div className="morph-grid">
            {courses.map((course) => (
              <ReadingMorphCard
                key={course.id}
                title={course.title}
                author={course._count.enrollments + " peserta · " + course._count.materials + " materi"}
                synopsis={course.description}
                stats={[
                  { value: String(course._count.enrollments), label: "Peserta" },
                  { value: String(waitingIn(course.id)), label: "Dinilai" },
                  { value: String(undecidedIn(course.id, course._count.enrollments)), label: "Putuskan" },
                  { value: String(course._count.assignments), label: "Latihan", restOnly: true },
                ]}
                scenes={courseScenes(course.title)}
                resumeLabel="Buka kelas"
                href={coursePath(course.id)}
                width="100%"
                height="440px"
              />
            ))}
          </div>
        ) : (
          <div className="panel list-panel"><p className="empty">Belum ada kelas yang kamu ajar. Hubungi admin untuk penugasan.</p></div>
        )}
      </section>
    </>
  );
}
