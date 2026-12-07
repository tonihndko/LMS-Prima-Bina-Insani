"use client";

// Elemen gaya diadaptasi dari "Corbel — Sales Analytics Dashboard" oleh Code and Chill
// (codeandchill.store/templates/corbel): pill tab yang meregang, angka yang menghitung naik, dan gauge.
// Warna memakai palet LMS (globals.css), bukan palet Corbel.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];

/** Angka yang menghitung naik ke nilainya sekali saat muncul. */
export function Count({ value, suffix = "", duration = 1.2, delay = 0.2 }: { value: number; suffix?: string; duration?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("id-ID") + suffix);
  useEffect(() => {
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

export interface PillLink { href: string; label: string; current: boolean }

// Posisi kapsul terakhir, di luar komponen: navbar bisa dipasang ulang saat pindah halaman,
// dan kapsul tetap meluncur dari posisi lama ke tab baru.
let lastPill: { x: number; w: number } | null = null;

/** Tab pill "liquid glass": kapsul biru meluncur ke tab aktif, meregang sebentar saat berpindah.
    Kapsul langsung bergerak saat tab diklik, tanpa menunggu halaman baru selesai dimuat. */
export function PillTabs({ items, label }: { items: PillLink[]; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const current = items.findIndex((it) => it.current);
  const pendingIndex = pending ? items.findIndex((it) => it.href === pending) : -1;
  const active = pendingIndex >= 0 ? pendingIndex : current;
  // Halaman baru sudah tampil: tab aktif dari alamat menggantikan klik yang tertunda.
  // Dipicu oleh perubahan alamat, bukan hanya tab aktif: "Kelas saya" bagi peserta dengan satu kelas
  // dialihkan kembali ke Ringkasan, jadi tab aktif tidak berubah dan klik tertunda harus tetap dibuang.
  const pathname = usePathname();
  useEffect(() => { setPending(null); }, [current, pathname]);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), 4000);
    return () => clearTimeout(t);
  }, [pending]);

  const place = useCallback((animated: boolean) => {
    const p = pill.current;
    const el = track.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!p) return;
    if (!el || !el.offsetWidth) { p.style.opacity = "0"; lastPill = null; return; }
    const x = el.offsetLeft, w = el.offsetWidth;
    const from = lastPill;
    lastPill = { x, w };
    p.style.opacity = "1";
    if (timer.current) clearTimeout(timer.current);
    const set = (tx: number, tw: number, stretch = "") => { p.style.width = tw + "px"; p.style.transform = `translateX(${tx}px)${stretch}`; };
    if (!animated || !from || (from.x === x && from.w === w)) {
      p.style.transition = "none"; set(x, w); void p.offsetWidth; p.style.transition = "";
      return;
    }
    // Mulai dari posisi lama tanpa transisi, lalu luncurkan ke posisi baru.
    if (p.style.transform === "" || p.dataset.mounted !== "1") {
      p.style.transition = "none"; set(from.x, from.w); void p.offsetWidth; p.style.transition = "";
    }
    p.dataset.mounted = "1";
    p.classList.add("is-stretching");
    set(x, w, " scaleX(1.09) scaleY(.94)");
    timer.current = setTimeout(() => { set(x, w); p.classList.remove("is-stretching"); }, 190);
  }, [active]);

  // ResizeObserver selalu memanggil place terbaru. Dulu observer memegang place lama (tab aktif sebelumnya):
  // saat tab Ringkasan/Materi/Latihan muncul, lebar navbar berubah sebelum observer diganti,
  // sehingga kapsul ditarik kembali ke "Kelas saya" walau tab aktif sudah pindah.
  const latestPlace = useRef(place);
  useLayoutEffect(() => { latestPlace.current = place; place(true); }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    let width = box.offsetWidth;
    // Hanya atur ulang bila lebar navbar benar-benar berubah (mis. tab bertambah atau jendela diubah).
    const ro = new ResizeObserver(() => { if (box.offsetWidth !== width) { width = box.offsetWidth; latestPlace.current(true); } });
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  return (
    <nav aria-label={label} className="cb-tabs">
      <div ref={track} className="cb-tabs-track">
        <span ref={pill} aria-hidden="true" className="cb-tabs-pill" />
        {items.map((it, i) => (
          <Link key={it.href} href={it.href} data-tab={i} aria-current={it.current ? "page" : undefined}
            className={"cb-tab" + (i === active ? " is-active" : "")} onClick={() => { if (!it.current) setPending(it.href); }}>{it.label}</Link>
        ))}
      </div>
    </nav>
  );
}

const TICKS = 31;
const ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
  // Dibulatkan agar server dan browser menghasilkan angka yang sama (hindari hydration mismatch).
  const f = (n: number) => Math.round(n * 100) / 100;
  return { x1: f(120 + r1 * Math.cos(a)), y1: f(125 - r1 * Math.sin(a)), x2: f(120 + r2 * Math.cos(a)), y2: f(125 - r2 * Math.sin(a)) };
});

// Warna progres: <50% merah, 50–69% kuning, 70–89% hijau, ≥90% biru.
export function gaugeTone(pct: number) {
  return pct >= 90 ? "blue" : pct >= 70 ? "green" : pct >= 50 ? "yellow" : "red";
}

/** Satu nilai yang di-tween menggerakkan busur, kenop, garis skala, dan angka. */
export function Gauge({ value, total, label, caption }: { value: number; total: number; label: string; caption?: ReactNode }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const reduce = useReducedMotion();
  const v = useMotionValue(reduce ? pct : 0);
  useEffect(() => {
    if (reduce) { v.set(pct); return; }
    const c = animate(v, pct, { duration: 1.7, delay: 0.35, ease: IN_OUT });
    return () => c.stop();
  }, [pct, reduce, v]);
  const len = useTransform(v, (x) => Math.max(0.001, x / 100));
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => Math.round(x) + "%");
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <figure className={"cb-gauge gauge-" + gaugeTone(pct)}>
      <svg viewBox="0 0 240 136" role="img" aria-label={`${label}: ${value} dari ${total} (${pct}%)`}>
        {TICK_LINES.map((tk, i) => (
          <line key={i} {...tk} className="cb-gauge-tick" style={{ opacity: i <= lit ? 0.85 : 0.16 }} />
        ))}
        <path d={ARC} className="cb-gauge-track" />
        <motion.path d={ARC} className="cb-gauge-value" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} className="cb-gauge-knob" />
        <motion.circle r={4} cx={kx} cy={ky} className="cb-gauge-dot" />
      </svg>
      <figcaption>
        <motion.strong>{txt}</motion.strong>
        <span>{caption ?? `${value} dari ${total}`}</span>
      </figcaption>
    </figure>
  );
}
