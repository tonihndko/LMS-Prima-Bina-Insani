import type { ReactNode } from "react";
import { logout } from "@/app/actions";
import { PortalNav } from "@/components/portal-nav";
import { UserMenu } from "@/components/user-menu";
import { Brand } from "@/components/brand";
import { requireUser } from "@/lib/access";
import { MagneticCursor } from "@/components/ui/magnetic-cursor";

export default async function ClassroomLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const isTeacher = user.role === "TEACHER";
  const home = isAdmin ? "/admin" : "/kelas";
  const label = { ADMIN: "Admin", TEACHER: "Pengajar", STUDENT: "Peserta" }[user.role];
  return (
    <div className="app-shell">
      <div className="cb-mesh" aria-hidden="true"><i /><i /><i /></div>
      {user.role === "STUDENT" && <div className="cb-grid" aria-hidden="true" />}
      <header className="cb-topbar">
        <Brand href={home} />
        <div className="cb-topbar-tabs"><PortalNav isAdmin={isAdmin} isTeacher={isTeacher} /></div>
        <div className="cb-topbar-end">
          <UserMenu name={user.name} role={label} email={user.email} logout={logout} />
        </div>
      </header>
      <main id="konten" className="workspace">
        <div className="container">
          {/* Kursor magnetik dan latar grid hanya untuk peserta. */}
          {user.role === "STUDENT" ? <MagneticCursor magneticFactor={0.4} cursorSize={28} contrastBoost={1} cursorColor="#93c5fd" blendMode="multiply">{children}</MagneticCursor> : children}
        </div>
      </main>
    </div>
  );
}
