"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { BookOpen, ClipboardCheck, FileText, LayoutGrid, Users, type LucideIcon } from "lucide-react";
import { PillTabs } from "@/components/ui/corbel";

type Item = { href: string; label: string; icon: LucideIcon; section?: boolean };

function useItems(isAdmin: boolean, isTeacher: boolean) {
  const pathname = usePathname();
  const { courseId } = useParams<{ courseId?: string }>();
  const course = courseId ? "/kelas/" + courseId : "";
  const items: Item[] = isAdmin
    ? [
        { href: "/admin", label: "Dasbor", icon: LayoutGrid },
        { href: "/admin/akun", label: "Akun", icon: Users, section: true },
        { href: "/admin/kelas", label: "Kelas", icon: BookOpen, section: true },
      ]
    : [
        { href: "/kelas", label: isTeacher ? "Dasbor" : "Kelas saya", icon: isTeacher ? LayoutGrid : BookOpen },
        ...(course ? [
          { href: course, label: "Ringkasan", icon: LayoutGrid },
          { href: course + "/materi", label: "Materi", icon: FileText, section: true },
          { href: course + "/latihan", label: "Latihan", icon: ClipboardCheck, section: true },
        ] : []),
      ];
  // Halaman di dalam bagian (mis. /admin/akun/…) tetap menyalakan tab bagiannya.
  const current = (it: Item) => pathname === it.href || (!!it.section && pathname.startsWith(it.href + "/"));
  return items.map((it) => ({ ...it, current: current(it) }));
}

/** Tab pill di bilah atas (layar lebar). */
export function PortalNav({ isAdmin, isTeacher = false }: { isAdmin: boolean; isTeacher?: boolean }) {
  const items = useItems(isAdmin, isTeacher);
  return <PillTabs label="Navigasi utama" items={items.map(({ href, label, current }) => ({ href, label, current }))} />;
}

/** Tombol ikon di dock (layar sempit), dengan label sebagai tooltip dan nama aksesibel. */
export function DockNav({ isAdmin, isTeacher = false }: { isAdmin: boolean; isTeacher?: boolean }) {
  const items = useItems(isAdmin, isTeacher);
  return (
    <>
      {items.map(({ href, label, icon: Icon, current }) => (
        <Link key={href} href={href} aria-label={label} aria-current={current ? "page" : undefined} className="cb-dock-btn cb-dock-nav" data-magnetic>
          <Icon size={18} aria-hidden="true" />
          <span className="cb-tipr">{label}</span>
        </Link>
      ))}
      <span className="cb-dock-sep cb-dock-nav" aria-hidden="true" />
    </>
  );
}
