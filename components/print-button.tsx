"use client";

import { Printer } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Cetak memakai dialog bawaan browser; pilih "Simpan sebagai PDF" untuk berkas PDF.
export function PrintButton({ label = "Cetak / Simpan PDF" }: { label?: string }) {
  return (
    <button type="button" className="button secondary compact no-print" onClick={() => window.print()}>
      <Printer size={16} aria-hidden="true" /> {label}
    </button>
  );
}

// Lembar cetak dipindah ke <body> agar saat cetak semua isi lain bisa di-display:none
// (konten yang hanya disembunyikan dengan visibility tetap memakan halaman kosong).
export function PrintPortal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? createPortal(children, document.body) : null;
}
