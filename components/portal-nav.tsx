"use client";

import { useParams, usePathname } from "next/navigation";
import { PillTabs } from "@/components/ui/corbel";

type Item = { href: string; label: string; section?: boolean };

function useItems(isAdmin: boolean, isTeacher: boolean) {
  const pathname = usePathname();
  const { courseId } = useParams<{ courseId?: string }>();
  const course = courseId ? "/kelas/" + courseId : "";
  const items: Item[] = isAdmin
    ? [
        { href: "/admin", label: "Dasbor" },
        { href: "/admin/akun", label: "Akun", section: true },
        { href: "/admin/kelas", label: "Kelas", section: true },
      ]
    : [
        { href: "/kelas", label: isTeacher ? "Dasbor" : "Kelas saya" },
        ...(course ? [
          { href: course, label: "Ringkasan" },
          { href: course + "/materi", label: "Materi", section: true },
          { href: course + "/latihan", label: "Latihan", section: true },
        ] : []),
      ];
  // Halaman di dalam bagian (mis. /admin/akun/…) tetap menyalakan tab bagiannya.
  const current = (it: Item) => pathname === it.href || (!!it.section && pathname.startsWith(it.href + "/"));
  return items.map((it) => ({ ...it, current: current(it) }));
}

/** Tab pill di bilah atas. */
export function PortalNav({ isAdmin, isTeacher = false }: { isAdmin: boolean; isTeacher?: boolean }) {
  const items = useItems(isAdmin, isTeacher);
  return <PillTabs label="Navigasi utama" items={items.map(({ href, label, current }) => ({ href, label, current }))} />;
}
