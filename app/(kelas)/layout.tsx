import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions";
import { DockNav, PortalNav } from "@/components/portal-nav";
import { Brand } from "@/components/brand";
import { requireUser } from "@/lib/access";
import { MagneticCursor } from "@/components/ui/magnetic-cursor";

export default async function ClassroomLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const isTeacher = user.role === "TEACHER";
  const home = isAdmin ? "/admin" : "/kelas";
  const label = { ADMIN: "Admin", TEACHER: "Pengajar", STUDENT: "Peserta" }[user.role];
  const initial = user.name.slice(0, 1).toUpperCase();
  return (
    <div className="app-shell">
      <div className="cb-mesh" aria-hidden="true"><i /><i /><i /></div>
      {user.role === "STUDENT" && <div className="cb-grid" aria-hidden="true" />}
      <header className="cb-topbar">
        <Brand href={home} />
        <div className="cb-topbar-tabs"><PortalNav isAdmin={isAdmin} isTeacher={isTeacher} /></div>
        <div className="cb-topbar-end">
          <span className="cb-live" title="Data di LMS ini adalah data simulasi"><i aria-hidden="true" />Data simulasi</span>
          <span className="cb-account">
            <span className="cb-account-text"><strong>{user.name}</strong><small>{label}</small></span>
            <span className="avatar" aria-hidden="true">{initial}</span>
          </span>
        </div>
      </header>
      {/* Dock: pill gelap di tepi kiri (layar lebar), bilah di bawah (layar sempit) */}
      <div className="cb-dock-wrap">
        <nav className="cb-dock" aria-label="Akun dan navigasi">
          <DockNav isAdmin={isAdmin} isTeacher={isTeacher} />
          <span className="cb-dock-btn cb-dock-me" title={user.name + " · " + label}>
            <span className="cb-dock-avatar" aria-hidden="true">{initial}</span>
            <span className="sr-only">Masuk sebagai {user.name}, {label}</span>
            <span className="cb-tipr">{user.name} · {label}</span>
          </span>
          <form action={logout}>
            <button className="cb-dock-btn" type="submit" aria-label="Keluar">
              <LogOut size={18} aria-hidden="true" />
              <span className="cb-tipr">Keluar</span>
            </button>
          </form>
        </nav>
      </div>
      <main id="konten" className="workspace">
        <div className="container">
          {/* Kursor magnetik dan latar grid hanya untuk peserta. */}
          {user.role === "STUDENT" ? <MagneticCursor magneticFactor={0.4} cursorSize={28} contrastBoost={1} cursorColor="#93c5fd" blendMode="multiply">{children}</MagneticCursor> : children}
        </div>
      </main>
    </div>
  );
}
