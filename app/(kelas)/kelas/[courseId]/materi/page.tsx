import Link from "next/link";
import { Flash } from "@/components/flash";
import { getCourse, requireUser } from "@/lib/access";
import { db } from "@/lib/db";
import { byChapter, coursePath, displayDate } from "@/lib/presentation";

export const metadata = { title: "Materi" };

export default async function MaterialsPage({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  const { courseId } = await params;
  const { ok } = await searchParams;
  const user = await requireUser();
  const course = await getCourse(courseId, user);
  const materials = await db.material.findMany({
    where: { courseId },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true, title: true, chapter: true, createdAt: true, _count: { select: { files: true } },
      completions: { where: { studentId: user.id }, select: { studentId: true } },
    },
  });
  const path = coursePath(courseId) + "/materi";

  return (
    <>
      <Flash ok={ok} />
      <header className="page-heading section-toolbar">
        <div><p className="eyebrow accent">{course.title}</p><h1>Materi</h1><p className="muted">Berkas pembelajaran untuk kelas ini.</p></div>
        {user.role === "TEACHER" && <Link className="button primary" href={path + "/baru"}>Unggah materi</Link>}
      </header>
      {materials.length ? byChapter(materials).map(([chapter, list]) => (
      <section key={chapter} className="chapter-group" aria-label={chapter}>
      <h2 className="chapter-title">{chapter}</h2>
      <div className="panel list-panel">
        {list.map((material) => (
          <article className="task-row" key={material.id}>
            <div className="task-main">
              <h3><Link href={path + "/" + material.id}>{material.title}</Link></h3>
              <p>{material._count.files} berkas · {displayDate(material.createdAt)}</p>
            </div>
            {user.role === "STUDENT" && (material.completions.length
              ? <span className="status status-done">Selesai</span>
              : <span className="status status-new">Belum selesai</span>)}
            <Link className="button secondary compact" href={path + "/" + material.id}>Lihat materi</Link>
          </article>
        ))}
      </div>
      </section>
      )) : <div className="panel list-panel"><p className="empty">Belum ada materi di kelas ini.</p></div>}
    </>
  );
}
