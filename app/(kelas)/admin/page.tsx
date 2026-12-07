import Link from "next/link";
import { AgreementTable, countPass, PassStackBar, ScoreBars } from "@/components/charts";
import { ScorePieFilter } from "@/components/score-pie-filter";
import { Count, Gauge } from "@/components/ui/corbel";
import { CardFilter } from "@/components/card-filter";
import { Flash } from "@/components/flash";
import { PassBadge } from "@/components/pass-status";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";

export const metadata = { title: "Dasbor admin" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const { ok } = await searchParams;
  const latest = { orderBy: [{ courseId: "asc" as const }, { studentId: "asc" as const }, { createdAt: "desc" as const }], distinct: ["courseId" as const, "studentId" as const] };
  const [accounts, courses, enrollments, predictions, evaluations, graded] = await Promise.all([
    db.user.count(),
    db.course.findMany({
      orderBy: { title: "asc" },
      select: {
        id: true, title: true,
        teacher: { select: { name: true, active: true } },
        _count: { select: { enrollments: true } },
        assignments: { select: { submissions: { select: { score: true } } } },
      },
    }),
    // ponytail: satu baris per penempatan; tambah paginasi atau filter bila peserta sudah ratusan.
    db.enrollment.findMany({
      orderBy: [{ course: { title: "asc" } }, { student: { name: "asc" } }],
      select: { courseId: true, studentId: true, course: { select: { title: true } }, student: { select: { name: true } } },
    }),
    db.prediction.findMany({ ...latest, select: { courseId: true, studentId: true, label: true } }),
    db.evaluation.findMany({ ...latest, select: { courseId: true, studentId: true, status: true } }),
    db.submission.findMany({ where: { score: { not: null } }, select: { studentId: true, score: true, assignment: { select: { courseId: true } } } }),
  ]);
  const key = (row: { courseId: string; studentId: string }) => row.courseId + "/" + row.studentId;
  const predictionOf = new Map(predictions.map((row) => [key(row), row.label]));
  const evaluationOf = new Map(evaluations.map((row) => [key(row), row.status]));
  const pairs = enrollments.flatMap((row) => {
    const prediction = predictionOf.get(key(row));
    const decision = evaluationOf.get(key(row));
    return prediction && decision ? [{ prediction, decision }] : [];
  });
  const participants = courses.reduce((total, course) => total + course._count.enrollments, 0);
  const allSubmissions = courses.flatMap((course) => course.assignments.flatMap((assignment) => assignment.submissions));
  const allScores = allSubmissions.filter(({ score }) => score !== null).map(({ score }) => score as number);
  // Rata-rata nilai tiap peserta per kelas, untuk pie kategori yang bisa diklik.
  const sums = new Map<string, { total: number; count: number }>();
  for (const { studentId, score, assignment } of graded) {
    const k = assignment.courseId + "/" + studentId;
    const sum = sums.get(k) ?? { total: 0, count: 0 };
    sums.set(k, { total: sum.total + (score as number), count: sum.count + 1 });
  }
  const averages = enrollments.flatMap((row) => {
    const sum = sums.get(key(row));
    return sum ? [{ key: key(row), name: row.student.name, course: row.course.title, average: Math.round(sum.total / sum.count) }] : [];
  });
  const stats = [["Akun", accounts], ["Kelas", courses.length], ["Penempatan peserta", participants]] as const;

  return (
    <>
      <Flash ok={ok} />
      <header className="course-banner">
        <div className="banner-copy">
          <p className="eyebrow">Administrasi · Data simulasi</p>
          <h1>Dasbor admin</h1>
          <p>Atur akun, penugasan pengajar, dan penempatan peserta dalam kelas.</p>
        </div>
        <Link className="button on-banner" href="/admin/akun">Kelola akun</Link>
      </header>
      <div className="stats" aria-label="Ringkasan administrasi">
        {stats.map(([label, value]) => <article className="stat" key={label}><span>{label}</span><strong><Count value={value} /></strong></article>)}
      </div>
      <section className="section monitor-card" aria-labelledby="progres-penilaian">
        <div className="monitor-head">
          <div><p className="eyebrow">Pemantauan</p><h2 id="progres-penilaian">Progres penilaian</h2></div>
          <span className="monitor-pill">Total jawaban dinilai: <strong>{allScores.length} / {allSubmissions.length}</strong></span>
        </div>
        <div className="monitor-grid">
          <div className="monitor-panel">
            <div className="monitor-panel-head"><span>Tingkat penilaian</span><small>Keseluruhan</small></div>
            <Gauge value={allScores.length} total={allSubmissions.length} label="Jawaban dinilai" caption={`${allScores.length} dari ${allSubmissions.length} jawaban dinilai`} />
          </div>
          <ScorePieFilter rows={averages} />
          <div className="monitor-panel is-histo">
            <div className="monitor-panel-head"><span>Distribusi nilai</span><small>Rentang 0–90+</small></div>
            <ScoreBars scores={allScores} />
            {!allScores.length && <p className="empty">Belum ada nilai yang tersimpan.</p>}
          </div>
        </div>
      </section>
      <section className="section" aria-labelledby="rekap-kelas">
        <div className="section-heading section-toolbar">
          <div><p className="eyebrow accent">Kelas</p><h2 id="rekap-kelas">Rekap kelas</h2></div>
          <Link className="button secondary compact" href="/admin/kelas">Kelola kelas</Link>
        </div>
        <CardFilter label="Cari kelas atau pengajar">
<div className="panel table-wrap" tabIndex={0} role="region" aria-label="Tabel rekap kelas">
          <table>
            <thead><tr><th scope="col">Kelas</th><th scope="col">Pengajar</th><th scope="col">Peserta</th><th scope="col">Latihan</th><th scope="col">Dinilai / Terkumpul</th></tr></thead>
            <tbody>
              {courses.map((course) => {
                const answers = course.assignments.flatMap((assignment) => assignment.submissions);
                return (
                  <tr key={course.id}>
                    <th scope="row"><Link className="inline-link" href={"/admin/kelas/" + course.id}>{course.title}</Link></th>
                    <td>{course.teacher.name}{!course.teacher.active && " (nonaktif)"}</td>
                    <td>{course._count.enrollments}</td>
                    <td>{course.assignments.length}</td>
                    <td>{answers.filter(({ score }) => score !== null).length} / {answers.length}</td>
                  </tr>
                );
              })}
              {!courses.length && <tr><td colSpan={5}>Belum ada kelas.</td></tr>}
            </tbody>
          </table>
        </div>
        </CardFilter>
      </section>
      <section className="section" aria-labelledby="status-kelulusan">
        <div className="section-heading">
          <p className="eyebrow accent">Evaluasi</p>
          <h2 id="status-kelulusan">Status kelulusan peserta</h2>
        </div>
        <CardFilter label="Cari kelas">
<div className="panel">
          {courses.map((course) => (
            <div className="class-pass" key={course.id} data-filter-row>
              <h3><Link className="inline-link" href={"/admin/kelas/" + course.id}>{course.title}</Link></h3>
              <PassStackBar
                counts={countPass(enrollments.filter((row) => row.courseId === course.id).map((row) => evaluationOf.get(key(row))))}
                label={"Keputusan pengajar kelas " + course.title}
              />
            </div>
          ))}
          {!courses.length && <p className="empty">Belum ada kelas.</p>}
        </div>
        </CardFilter>
        <p className="muted small small-gap">Batang dihitung dari keputusan pengajar terbaru per peserta, bukan dari prediksi.</p>
        <div className="panel section-gap">
          <div className="agreement-head"><h3>Prediksi dibanding keputusan (semua kelas)</h3></div>
          <AgreementTable pairs={pairs} />
        </div>
        <CardFilter label="Cari peserta, kelas, atau status">
<div className="panel table-wrap section-gap" tabIndex={0} role="region" aria-label="Tabel status kelulusan peserta">
          <table>
            <thead><tr><th scope="col">Peserta</th><th scope="col">Kelas</th><th scope="col">Prediksi</th><th scope="col">Keputusan pengajar</th></tr></thead>
            <tbody>
              {enrollments.map((row) => (
                <tr key={key(row)}>
                  <th scope="row">{row.student.name}</th>
                  <td><Link className="inline-link" href={"/admin/kelas/" + row.courseId}>{row.course.title}</Link></td>
                  <td><PassBadge status={predictionOf.get(key(row))} /></td>
                  <td><PassBadge status={evaluationOf.get(key(row))} /></td>
                </tr>
              ))}
              {!enrollments.length && <tr><td colSpan={4}>Belum ada peserta dalam kelas.</td></tr>}
            </tbody>
          </table>
        </div>
        </CardFilter>
        <p className="muted small small-gap">Prediksi hanya bahan pertimbangan. Status kelulusan yang berlaku adalah keputusan pengajar.</p>
      </section>
    </>
  );
}
