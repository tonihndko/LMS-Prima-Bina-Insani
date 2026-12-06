import Link from "next/link";
import { Breadcrumb } from "@/components/breadcrumb";
import { CourseForm } from "@/components/course-form";
import { Flash } from "@/components/flash";
import { requireAdmin } from "@/lib/access";
import { db } from "@/lib/db";
import { courseScenes } from "@/lib/presentation";
import ReadingMorphCard from "@/components/ui/reading-morph-card";

export const metadata = { title: "Kelola kelas" };

export default async function AdminClassesPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const { ok } = await searchParams;
  const [courses, teachers] = await Promise.all([
    db.course.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true, description: true, teacher: { select: { name: true } }, _count: { select: { enrollments: true, assignments: true, materials: true } } },
    }),
    db.user.findMany({
      where: { role: "TEACHER", active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <Flash ok={ok} />
      <Breadcrumb items={[
        { href: "/admin", label: "Dasbor admin" },
        { href: "/admin/kelas", label: "Kelas" },
      ]} />
      <header className="page-heading"><p className="eyebrow accent">Administrasi</p><h1>Kelola kelas</h1></header>
      {courses.length ? (
        <div className="morph-grid" aria-label="Daftar kelas">
          {courses.map((course) => (
            <ReadingMorphCard
              key={course.id}
              title={course.title}
              author={"Pengajar: " + course.teacher.name}
              synopsis={course.description}
              stats={[
                { value: String(course._count.enrollments), label: "Peserta" },
                { value: String(course._count.materials), label: "Materi" },
                { value: String(course._count.assignments), label: "Latihan" },
              ]}
              scenes={courseScenes(course.title)}
              resumeLabel="Kelola kelas"
              href={"/admin/kelas/" + course.id}
              width="100%"
              height="420px"
            />
          ))}
        </div>
      ) : (
      <section className="panel list-panel" aria-label="Daftar kelas">
          <p className="empty empty-rich">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" aria-hidden="true"><path d="M4 5h16v14H4V5Zm3 4h10M7 13h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Belum ada kelas. Buat kelas pertama dari formulir di bawah.
          </p>
      </section>
      )}
      <section className="section panel form-panel">
        <h2>Buat kelas</h2>
        {teachers.length ? <CourseForm teachers={teachers} /> : <p className="muted">Buat akun pengajar aktif sebelum menambahkan kelas.</p>}
      </section>
    </>
  );
}
