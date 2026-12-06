import Link from "next/link";
import { ChevronDown, ClipboardCheck, FileText } from "lucide-react";
import { setMaterialCompleted } from "@/app/material-actions";
import { assignmentPath, coursePath, courseScenes, displayDate, isLate } from "@/lib/presentation";

type Assignment = { id: string; title: string; createdAt: Date; dueAt: Date | null; submissions: { score: number | null; submittedAt: Date }[] };
type Material = { id: string; title: string; createdAt: Date; completions: unknown[] };
type Item =
  | { kind: "materi"; id: string; title: string; createdAt: Date; done: boolean }
  | { kind: "latihan"; id: string; title: string; createdAt: Date; done: boolean; dueAt: Date | null; submission?: Assignment["submissions"][number] };

const WEEK = 7 * 86_400_000;

// Halaman kelas untuk peserta: header bergambar, tab Kursus/Nilai, isi kelas per pekan, dan indeks di samping.
// Pekan dihitung dari tanggal materi/latihan dibuat, relatif ke item paling awal di kelas.
export function StudentCourse({ course, materials, assignments, tab }: {
  course: { id: string; title: string; description: string; teacher: { name: string } };
  materials: Material[];
  assignments: Assignment[];
  tab: "kursus" | "nilai";
}) {
  const items: Item[] = [
    ...materials.map((m) => ({ kind: "materi" as const, id: m.id, title: m.title, createdAt: m.createdAt, done: m.completions.length > 0 })),
    ...assignments.map((a) => ({ kind: "latihan" as const, id: a.id, title: a.title, createdAt: a.createdAt, dueAt: a.dueAt, submission: a.submissions[0], done: a.submissions.length > 0 })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.kind === "materi" ? -1 : 1));
  const start = items[0]?.createdAt.getTime() ?? 0;
  const weeks = new Map<number, Item[]>();
  for (const item of items) {
    const week = Math.floor((item.createdAt.getTime() - start) / WEEK) + 1;
    weeks.set(week, [...(weeks.get(week) ?? []), item]);
  }
  const done = items.filter((item) => item.done).length;
  const progress = items.length ? Math.round((done / items.length) * 100) : 0;
  const cover = courseScenes(course.title)[0];
  const base = coursePath(course.id);

  return (
    <div className="sc-layout">
      <aside className="sc-index" aria-label="Indeks kelas">
        <p className="sc-index-title">Indeks kelas</p>
        {[...weeks].map(([week, list]) => (
          <div key={week} className="sc-index-week">
            <a href={"#pekan-" + week}>Pekan {week}</a>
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
        <header className="sc-hero" style={{ backgroundImage: `url(${cover.src})` }}>
          <div className="sc-hero-chips">
            <span>Prima Bina Insani</span>
            <span>{course.teacher.name}</span>
            <span>{weeks.size} pekan</span>
          </div>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
          <div className="sc-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progres kelas">
            <span style={{ width: progress + "%" }} />
          </div>
          <p className="sc-progress-label">Progres {progress}% · {done} dari {items.length} materi dan latihan</p>
        </header>

        <nav className="sc-tabs" aria-label="Navigasi kelas">
          <Link data-magnetic href={base} aria-current={tab === "kursus" ? "page" : undefined}>Kursus</Link>
          <Link data-magnetic href={base + "?tab=nilai"} aria-current={tab === "nilai" ? "page" : undefined}>Nilai</Link>
        </nav>

        {tab === "nilai" ? <Grades courseId={course.id} assignments={assignments} /> : (
          items.length ? [...weeks].map(([week, list]) => (
            <details key={week} id={"pekan-" + week} className="sc-week" open>
              <summary>
                <h2>Pekan {week}</h2>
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
