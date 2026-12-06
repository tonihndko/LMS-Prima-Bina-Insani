"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Sparkles } from "lucide-react";

// Menu akun di pojok kanan atas: tombol pill membuka panel berisi identitas, status data simulasi, dan Keluar.
export function UserMenu({ name, role, email, logout }: { name: string; role: string; email: string; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const initial = name.slice(0, 1).toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={wrap} className={"user-menu" + (open ? " is-open" : "")}>
      <button type="button" data-magnetic className="user-trigger" aria-expanded={open} aria-controls="user-popover" onClick={() => setOpen((v) => !v)}>
        <span className="trigger-meta"><span className="trigger-name">{name}</span><span className="trigger-role">{role}</span></span>
        <span className="trigger-avatar" aria-hidden="true">{initial}</span>
        <ChevronDown className="trigger-chevron" size={14} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <div id="user-popover" className="user-popover" inert={!open}>
        <div className="popover-header">
          <span className="popover-avatar" aria-hidden="true">{initial}</span>
          <span className="popover-identity">
            <span className="popover-name-row"><span className="popover-name">{name}</span><span className="role-badge">{role}</span></span>
            <span className="popover-email">{email}</span>
          </span>
        </div>
        <p className="menu-item menu-item--static" title="Data di LMS ini adalah data simulasi">
          <span className="menu-item-left"><Sparkles className="menu-icon" size={16} aria-hidden="true" />Data simulasi</span>
          <span className="sim-pill"><span className="sim-dot" aria-hidden="true" />Aktif</span>
        </p>
        <div className="menu-divider" aria-hidden="true" />
        <form action={logout}>
          <button type="submit" className="menu-item menu-item--danger">
            <span className="menu-item-left"><LogOut className="menu-icon" size={16} aria-hidden="true" />Keluar</span>
          </button>
        </form>
      </div>
    </div>
  );
}
