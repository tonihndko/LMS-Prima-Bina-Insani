"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";

type Item = { href: string; label: string; section?: boolean };

export function PortalNav({ isAdmin, isTeacher = false }: { isAdmin: boolean; isTeacher?: boolean }) {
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

  return (
    <nav className="portal-nav" aria-label="Navigasi utama">
      {items.map(({ href, label, section }) => (
        <Link
          key={href}
          href={href}
          className="nav-link"
          aria-current={pathname === href ? "page" : section && pathname.startsWith(href + "/") ? "location" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
