import Link from "next/link";
import { ChevronDown, ClipboardCheck, FileText } from "lucide-react";
import { setMaterialCompleted } from "@/app/material-actions";
import { assignmentPath, byChapter, NO_CHAPTER, coursePath, displayDate, isLate } from "@/lib/presentation";
import { CourseHero } from "@/components/course-hero";
import { PassBadge } from "@/components/pass-status";
import { PrintButton, PrintPortal } from "@/components/print-button";
import { INSTITUTION_ADDRESS, PLATFORM_NAME } from "@/lib/brand";
import type { PassStatus } from "@/generated/prisma/enums";

type Graduation = { status: PassStatus | null; decidedAt: Date | null; report: { content: string; publishedAt: Date | null; author: { name: string } } | null };

type Assignment = { id: string; title: string; chapter: string | null; createdAt: Date; dueAt: Date | null; submissions: { score: number | null; submittedAt: Date }[] };
type Material = { id: string; title: string; chapter: string | null; createdAt: Date; completions: unknown[] };
type Item =
  | { kind: "materi"; id: string; title: string; chapter: string | null; createdAt: Date; done: boolean }
  | { kind: "latihan"; id: string; title: string; chapter: string | null; createdAt: Date; done: boolean; dueAt: Date | null; submission?: Assignment["submissions"][number] };

// Halaman kelas untuk peserta: header bergambar, tab Kursus/Nilai, isi kelas per pekan, dan indeks di samping.
// Isi dikelompokkan per bab (diisi pengajar di form materi/latihan); item tanpa bab di akhir.
export function StudentCourse({ course, materials, assignments, graduation, studentName, tab }: {
  course: { id: string; title: string; description: string; teacher: { name: string } };
  materials: Material[];
  assignments: Assignment[];
  graduation: Graduation;
  studentName: string;
  tab: "kursus" | "nilai";
}) {
  const items: Item[] = [
    ...materials.map((m) => ({ kind: "materi" as const, id: m.id, title: m.title, chapter: m.chapter, createdAt: m.createdAt, done: m.completions.length > 0 })),
    ...assignments.map((a) => ({ kind: "latihan" as const, id: a.id, title: a.title, chapter: a.chapter, createdAt: a.createdAt, dueAt: a.dueAt, submission: a.submissions[0], done: a.submissions.length > 0 })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.kind === "materi" ? -1 : 1));
  const chapters = byChapter(items);
  const done = items.filter((item) => item.done).length;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;
  const base = coursePath(course.id);

  return (
    <div className="sc-layout">
      <aside className="sc-index" aria-label="Indeks kelas">
        <p className="sc-index-title">Indeks kelas</p>
        {chapters.map(([chapter, list], i) => (
          <div key={chapter} className="sc-index-week">
            <a href={"#bab-" + (i + 1)}>{chapter}</a>
            <ul>
              {list.map((item) => (
                <li key={item.id}>
                  <i className={item.done ? "is-done" : undefined} aria-hidden="true" />
                  <a href={(item.kind === "materi" ? "#m-" : "#l-") + item.id}>{item.title}</a>
                  {item.done && <span className="sr-only"> (selesai)</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </aside>

      <div className="sc-main">
        <CourseHero title={course.title} description={course.description}
          chips={["Prima Bina Insani", course.teacher.name, chapters.filter(([chapter]) => chapter !== NO_CHAPTER).length + " bab"]}>
          <div className="sc-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progres kelas">
            <span style={{ width: progress + "%" }} />
          </div>
          <p className="sc-progress-label">Progres {progress}% · {done} dari {items.length} materi dan latihan</p>
        </CourseHero>

        <nav className="sc-tabs" aria-label="Navigasi kelas">
          <Link data-magnetic href={base} aria-current={tab === "kursus" ? "page" : undefined}>Kursus</Link>
          <Link data-magnetic href={base + "?tab=nilai"} aria-current={tab === "nilai" ? "page" : undefined}>Nilai</Link>
        </nav>

        {tab === "nilai" ? <><GraduationCard graduation={graduation} />
          {graduation.status === "LULUS" && graduation.report && (
            <PrintSheet studentName={studentName} course={course} materials={materials} assignments={assignments} report={graduation.report} />
          )}<Grades courseId={course.id} assignments={assignments} /></> : (
          items.length ? chapters.map(([chapter, list], i) => (
            <details key={chapter} id={"bab-" + (i + 1)} className="sc-week" open>
              <summary>
                <h2>{chapter}</h2>
                <span className="sc-week-count">{list.filter((item) => item.done).length}/{list.length} selesai</span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <div className="sc-items">
                {list.map((item) => item.kind === "materi" ? (
                  <article key={item.id} id={"m-" + item.id} className="sc-item">
                    <span className="sc-icon is-materi" aria-hidden="true"><FileText size={22} /></span>
                    <div className="sc-item-main">
                      <span className="sc-type">Materi</span>
                      <Link href={base + "/materi/" + item.id}>{item.title}</Link>
                    </div>
                    <form action={setMaterialCompleted.bind(null, course.id, item.id, !item.done, "course")}>
                      <button data-magnetic type="submit" className={"sc-state" + (item.done ? " is-done" : "")} aria-pressed={item.done}>
                        {item.done ? "Selesai" : "Tandai selesai"}
                      </button>
                    </form>
                  </article>
                ) : (
                  <article key={item.id} id={"l-" + item.id} className="sc-item">
                    <span className="sc-icon is-latihan" aria-hidden="true"><ClipboardCheck size={22} /></span>
                    <div className="sc-item-main">
                      <span className="sc-type">Latihan{item.dueAt && " · tenggat " + displayDate(item.dueAt)}</span>
                      <Link href={assignmentPath(course.id, item.id)}>{item.title}</Link>
                    </div>
                    <Link data-magnetic className={"sc-state" + (item.done ? " is-done" : "")} href={assignmentPath(course.id, item.id)}>
                      {!item.submission ? "Kerjakan"
                        : item.submission.score !== null ? "Nilai " + item.submission.score
                        : isLate(item.submission.submittedAt, item.dueAt) ? "Terkirim, terlambat" : "Terkirim"}
                    </Link>
                  </article>
                ))}
              </div>
            </details>
          )) : <p className="panel empty">Belum ada materi atau latihan di kelas ini.</p>
        )}
      </div>
    </div>
  );
}

// Hanya keputusan pengajar yang ditampilkan, bukan prediksi model.
function GraduationCard({ graduation: { status, decidedAt, report } }: { graduation: Graduation }) {
  return (
    <section className="sc-week sc-graduation" aria-labelledby="kelulusan-saya">
      <div className="sc-grades-head">
        <h2 id="kelulusan-saya">Status kelulusan</h2>
        <PassBadge status={status} prefix={status ? undefined : "Keputusan"} />
      </div>
      {!status ? <p className="muted">Pengajar belum menetapkan status kelulusan Anda di kelas ini.</p>
        : <p className="muted">Ditetapkan pengajar {displayDate(decidedAt!)}.</p>}
      {status === "LULUS" && (report ? (
        <article className="sc-report">
          <h3>Laporan kelulusan</h3>
          <p className="prose">{report.content}</p>
          <p className="muted">{report.author.name} · terbit {displayDate(report.publishedAt!)}</p>
          <PrintButton />
        </article>
      ) : <p className="muted">Laporan kelulusan sedang disiapkan pengajar.</p>)}
    </section>
  );
}

// Lembar cetak laporan kelulusan. Hanya tampil saat dicetak (lihat @media print di globals.css).
function PrintSheet({ studentName, course, materials, assignments, report }: {
  studentName: string;
  course: { title: string; teacher: { name: string } };
  materials: Material[];
  assignments: Assignment[];
  report: NonNullable<Graduation["report"]>;
}) {
  const scores = assignments.flatMap(({ submissions }) => submissions[0]?.score ?? []);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const doneMaterials = materials.filter((m) => m.completions.length).length;
  const submitted = assignments.filter((a) => a.submissions.length).length;
  const date = report.publishedAt!.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <PrintPortal>
    <article className="print-sheet" aria-hidden="true">
      <header className="ps-kop">
        <img src="/logo-prima-bina-insani.svg" alt="" />
        <div><strong>{PLATFORM_NAME}</strong><span>Lembaga Pelatihan · {INSTITUTION_ADDRESS}</span></div>
      </header>
      <h1>Laporan Kelulusan Peserta</h1>
      <dl className="ps-data">
        <dt>Nama</dt><dd>{studentName}</dd>
        <dt>Kelas</dt><dd>{course.title}</dd>
        <dt>Pengajar</dt><dd>{course.teacher.name}</dd>
        <dt>Status</dt><dd><span className="ps-badge">LULUS</span></dd>
      </dl>
      <div className="ps-stats">
        <div><span>Rata-rata nilai</span><strong>{average ?? "–"}</strong></div>
        <div><span>Materi selesai</span><strong>{materials.length ? Math.round((doneMaterials / materials.length) * 100) + "%" : "–"}</strong></div>
        <div><span>Latihan dikumpulkan</span><strong>{submitted} / {assignments.length}</strong></div>
      </div>
      <p className="ps-body">{report.content}</p>
      <footer className="ps-sign">
        <span>Diterbitkan {date}</span>
        <span>Pengajar,</span>
        <strong>{report.author.name}</strong>
      </footer>
    </article>
    </PrintPortal>
  );
}

function Grades({ courseId, assignments }: { courseId: string; assignments: Assignment[] }) {
  const scores = assignments.flatMap(({ submissions }) => submissions[0]?.score ?? []);
  const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  return (
    <section className="sc-week" aria-labelledby="nilai-saya">
      <div className="sc-grades-head">
        <h2 id="nilai-saya">Nilai saya</h2>
        <span>Rata-rata <strong>{average ?? "–"}</strong></span>
      </div>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Tabel nilai latihan">
        <table>
          <thead><tr><th scope="col">Latihan</th><th scope="col">Dikirim</th><th scope="col">Status</th><th scope="col">Nilai</th></tr></thead>
          <tbody>
            {assignments.length ? [...assignments].reverse().map((a) => {
              const sub = a.submissions[0];
              return (
                <tr key={a.id}>
                  <th scope="row"><Link className="inline-link" href={assignmentPath(courseId, a.id)}>{a.title}</Link></th>
                  <td>{sub ? displayDate(sub.submittedAt) : "–"}</td>
                  <td>{!sub ? "Belum dikumpulkan" : isLate(sub.submittedAt, a.dueAt) ? "Terlambat" : "Tepat waktu"}</td>
                  <td>{sub?.score ?? (sub ? "Menunggu" : "–")}</td>
                </tr>
              );
            }) : <tr><td colSpan={4}>Belum ada latihan.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
